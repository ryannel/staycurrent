// Figure 6: encoding the parts. Search A is "blue:mug" tagged "gift"; search B is
// "blue" tagged "mug:gift". Each search's parts travel into a row behind the key's
// readable prefix, and the row is joined into the key the cache sees. Joined with
// colons, the two searches make one key; escaped, or encoded and digested, they make
// two. Digests are SHA-256 of the compact JSON [term, tag, 1], computed by the
// article's evidence script (keys.py).
import { chip, chipWidth, makeScene, phase, pulse, svg, text, travel } from '../bounce/ink.mjs';
import { keyRow } from './kit.mjs';

const D = 10;
const PREFIX = 'search:v1:north:en-GB:GBP';
const SEARCHES = [
  { name: 'Search A', term: 'blue:mug', tag: 'gift', colour: '--c1', digest: '38f301ac86a2…' },
  { name: 'Search B', term: 'blue', tag: 'mug:gift', colour: '--c0', digest: 'ccdc424bc21c…' },
];
const enc = s => s.replace(/%/g, '%25').replace(/:/g, '%3A');
const json = q => `["${q.term}","${q.tag}",1]`;
// The parts after the prefix, as each tab writes them, and the key they join into.
const partsFor = (v, q) => v === 'join' ? [q.term, q.tag] : v === 'escape' ? [enc(q.term), enc(q.tag)] : [json(q)];
const keyFor = (v, q) => `${PREFIX}:${v === 'digest' ? q.digest : partsFor(v, q).join(':')}`;
const outcome = {
  join: ['One key for two searches', 'B is shown A’s results', '--miss'],
  escape: ['Two searches, two keys', 'a colon inside a part becomes %3A', '--cache'],
  digest: ['Two searches, two keys', 'a digest of each encoded request', '--cache'],
};
const AT = i => 0.6 + i * 3;

function draw(t, variant, small) {
  const v = outcome[variant] ? variant : 'join';
  const now = t * D;
  const W = small ? 440 : 760, size = small ? 17 : 15;
  const X = small ? 16 : 24, PX = small ? 16 : 134;
  const searchY = i => (small ? 44 : 44) + i * (small ? 130 : 120);
  const partsY = i => searchY(i) + (small ? 50 : 50);
  const head = small ? 296 : 276;
  const KY = small ? [334, 376] : [312, 354];
  const same = v === 'join';
  let s = '';
  SEARCHES.forEach((q, i) => {
    const y = searchY(i), a = AT(i);
    s += text(X, y + 6, q.name, { size: small ? 17 : 19, weight: 600, anchor: 'start' });
    const tx = X + (small ? 96 : 110);
    s += text(tx, y - 22, 'term', { size: 15, colour: '--muted', anchor: 'start' });
    s += chip(tx, y, q.term, q.colour, { anchor: 'start', size });
    const gx = tx + chipWidth(q.term, size) + 16;
    s += text(gx, y - 22, 'tag', { size: 15, colour: '--muted', anchor: 'start' });
    s += chip(gx, y, q.tag, q.colour, { anchor: 'start', size });
    // The key's parts: the readable prefix, then the search's own parts.
    const parts = [small ? 'search:v1:…:GBP' : PREFIX, ...partsFor(v, q)];
    const row = keyRow(parts, PX, partsY(i), { size, anchor: 'start' });
    let shown = 0;
    if (now >= a) shown = 1;
    const sources = v === 'digest' ? [[tx + chipWidth(q.term, size) / 2, y]] : [[tx + chipWidth(q.term, size) / 2, y], [gx + chipWidth(q.tag, size) / 2, y]];
    sources.forEach((from, j) => {
      const b = a + 0.2 + j * 0.35, e = b + 0.6;
      if (now >= e) shown = j + 2;
      else s += travel(now, b, e, from, [row.centres[j + 1], partsY(i)], parts[j + 1], q.colour, { size });
    });
    if (!small && v !== 'digest') s += text(X, partsY(i) + 6, 'parts', { size: 15, colour: '--muted', anchor: 'start' });
    if (!small && v === 'digest') s += text(X, partsY(i) + 6, 'encoded', { size: 15, colour: '--muted', anchor: 'start' });
    s += row.draw(shown, parts.map((_, j) => (j ? q.colour : '--ink')));
    // The row joins into one string, which travels to the cache.
    const key = keyFor(v, q), joinAt = a + 1.4, land = joinAt + 0.8;
    const slot = same ? KY[0] : KY[i];
    s += travel(now, joinAt, land, [PX + row.total / 2, partsY(i)], [X + chipWidth(key, size) / 2, slot], key, q.colour, { size });
    if (now >= land && !(same && i === 1)) {
      const hitByB = same && now >= AT(1) + 2.2;
      s += chip(X, slot, key, hitByB ? '--miss' : q.colour, { anchor: 'start', size });
    }
    s += pulse(now, land, X + chipWidth(key, size) / 2, slot, same && i === 1 ? '--miss' : q.colour, chipWidth(key, size) / 2.4, 0.6);
  });
  s += text(X, head, 'Keys in the cache', { size: small ? 17 : 18, weight: 600, colour: '--muted', anchor: 'start' });
  if (same && now >= AT(1) + 2.2) s += text(X, KY[1] + 6, 'B’s key is the same string, so B hits A’s entry', { size: small ? 16 : 18, weight: 600, colour: '--miss', anchor: 'start', opacity: phase(now, AT(1) + 2.2, AT(1) + 2.8) });
  const ty = KY[1] + (small ? 66 : 64);
  if (now >= 7.6) {
    const [big, sub, colour] = outcome[v];
    s += text(W / 2, ty, big, { size: small ? 19 : 21, weight: 600, colour });
    s += text(W / 2, ty + 28, sub, { size: small ? 16 : 17, colour: '--muted' });
  }
  return svg(s, small, W, ty + 46);
}

const alts = {
  join: 'Search A is the term blue:mug with the tag gift. Search B is the term blue with the tag mug:gift. Each search’s term and tag go behind the prefix search:v1:north:en-GB:GBP and are joined with colons. Both make the key search:v1:north:en-GB:GBP:blue:mug:gift, so there is one entry for two searches, and B is shown A’s results.',
  escape: 'The same two searches with each part escaped, so a colon inside a part becomes %3A. Search A makes search:v1:north:en-GB:GBP:blue%3Amug:gift and search B makes search:v1:north:en-GB:GBP:blue:mug%3Agift: two keys.',
  digest: 'The same two searches written as compact JSON, ["blue:mug","gift",1] and ["blue","mug:gift",1], and hashed with SHA-256. The keys keep the readable prefix, search:v1:north:en-GB:GBP:, and end in different digests, beginning 38f301ac86a2 for A and ccdc424bc21c for B.',
};

export const encoding = makeScene({
  title: 'Encoding the parts',
  duration: D * 1000,
  defaultVariant: 'join',
  actions: [{ value: 'join', label: 'Join with colons' }, { value: 'escape', label: 'Escape each part' }, { value: 'digest', label: 'Digest the encoding' }],
  draw,
  alt: alts.join,
  altFor: v => alts[v] ?? alts.join,
  textAlternative: `${alts.join} ${alts.escape} ${alts.digest}`,
  caption: 'Two different searches, each joined behind the same readable prefix. Joined with colons, they make one key; escaped, or encoded and hashed, they make two. The digests are cut short here; each is 64 hexadecimal digits.',
});

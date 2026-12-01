// Figure 5: encoding the parts. Search A is "blue:mug" tagged "gift"; search B is
// "blue" tagged "mug:gift". Joined with colons they make one key; escaped, or encoded
// and digested, they make two. Digests are SHA-256 of the compact JSON [term, tag, 1],
// computed by the article's evidence script (keys.py).
import { chip, chipWidth, makeScene, phase, pulse, svg, text, travel } from '../bounce/ink.mjs';

const D = 10;
const SEARCHES = [
  { name: 'Search A', term: 'blue:mug', tag: 'gift', colour: '--c1', digest: '38f301ac86a2…' },
  { name: 'Search B', term: 'blue', tag: 'mug:gift', colour: '--c0', digest: 'ccdc424bc21c…' },
];
const enc = s => s.replace(/%/g, '%25').replace(/:/g, '%3A');
const keyFor = (v, q) => v === 'join' ? `search:north:${q.term}:${q.tag}`
  : v === 'escape' ? `search:v1:north:${enc(q.term)}:${enc(q.tag)}`
  : `search:v1:north:en-GB:GBP:${q.digest}`;
const outcome = {
  join: ['One key for two searches', 'B is shown A’s results', '--miss'],
  escape: ['Two searches, two keys', 'a colon inside a part becomes %3A', '--cache'],
  digest: ['Two searches, two keys', 'a digest of each encoded request', '--cache'],
};

function draw(t, variant, small) {
  const v = outcome[variant] ? variant : 'join';
  const now = t * D;
  const W = small ? 440 : 760, size = small ? 14 : 16;
  const X = small ? 16 : 24;
  let s = '';
  SEARCHES.forEach((q, i) => {
    const y = small ? 40 + i * 92 : 44 + i * 84;
    s += text(X, y + 6, q.name, { size: small ? 17 : 19, weight: 600, anchor: 'start' });
    const tx = X + (small ? 96 : 110);
    s += text(tx, y - 20, 'term', { size: 14, colour: '--muted', anchor: 'start' });
    s += chip(tx, y, q.term, q.colour, { anchor: 'start', size });
    const gx = tx + chipWidth(q.term, size) + 16;
    s += text(gx, y - 20, 'tag', { size: 14, colour: '--muted', anchor: 'start' });
    s += chip(gx, y, q.tag, q.colour, { anchor: 'start', size });
    if (v === 'digest' && !small) {
      const json = `["${q.term}","${q.tag}",1]`;
      s += text(560, y - 20, 'encoded', { size: 14, colour: '--muted', anchor: 'start' });
      s += chip(560, y, json, '--muted', { anchor: 'start', size: 14, opacity: phase(now, 0.8 + i * 2.6, 1.4 + i * 2.6) });
    }
  });
  // Each search's key travels down into the cache's list of keys.
  const KY = small ? [236, 286] : [236, 290];
  const same = v === 'join';
  SEARCHES.forEach((q, i) => {
    const key = keyFor(v, q), a = 1.2 + i * 2.6;
    const from = [W / 2, small ? 40 + i * 92 : 44 + i * 84];
    const y = same ? KY[0] : KY[i];
    s += travel(now, a, a + 1.2, from, [W / 2, y], key, q.colour, { size: small ? 13 : 15 });
    if (now >= a + 1.2) {
      if (!(same && i === 1)) s += chip(W / 2, y, key, same && now >= a + 1.2 && i === 0 && now >= 3.8 + 1.2 ? '--miss' : q.colour, { size: small ? 13 : 15 });
      s += pulse(now, a + 1.2, W / 2, y, same && i === 1 ? '--miss' : q.colour, chipWidth(key, 15) / 2.4, 0.6);
    }
  });
  if (same && now >= 1.2 + 2.6 + 1.2) s += text(W / 2, KY[1], 'B’s key is the same string, so B hits A’s entry', { size: small ? 16 : 18, weight: 600, colour: '--miss', opacity: phase(now, 5, 5.6) });
  if (!small) s += text(W - 16, KY[0] - 40, 'Keys in the cache', { size: 18, weight: 600, colour: '--muted', anchor: 'end' });
  if (now >= 7.4) {
    const [big, sub, colour] = outcome[v];
    const ty = KY[1] + (small ? 66 : 70);
    s += text(W / 2, ty, big, { size: small ? 19 : 21, weight: 600, colour });
    s += text(W / 2, ty + 28, sub, { size: small ? 16 : 17, colour: '--muted' });
  }
  return svg(s, small, W, KY[1] + (small ? 118 : 122));
}

const alts = {
  join: 'Search A is the term blue:mug with the tag gift. Search B is the term blue with the tag mug:gift. Joined with colons, both make the key search:north:blue:mug:gift, so there is one entry for two searches, and B is shown A’s results.',
  escape: 'The same two searches with each part escaped, so a colon inside a part becomes %3A. Search A makes search:v1:north:blue%3Amug:gift and search B makes search:v1:north:blue:mug%3Agift: two keys.',
  digest: 'The same two searches written as compact JSON, ["blue:mug","gift",1] and ["blue","mug:gift",1], and hashed with SHA-256. The keys keep a readable prefix, search:v1:north:en-GB:GBP:, and end in different digests, beginning 38f301ac86a2 for A and ccdc424bc21c for B.',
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
  caption: 'Two different searches. Joined with colons, they make one key; escaped, or encoded and hashed, they make two. The digests are cut short here; each is 64 hexadecimal digits.',
});

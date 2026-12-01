// Figure 7: format versions in a rolling deploy. Old servers store the price as text
// in pounds ("20.00", format 1); new servers store whole pence (2000, format 2). Six
// requests for the mug's card arrive in turn from new and old servers. Four ways of
// sharing the cache, with what each request found, did and showed.
import { chip, curve, disc, makeScene, phase, pulse, server, svg, text, travel } from '../bounce/ink.mjs';

const D = 12;
const ORDER = ['new', 'old', 'old', 'new', 'old', 'new'];
const SHOW = { 1: '"20.00"', 2: '2000' };

// Simulate the cache for each policy. Entries map key -> format.
function simulate(policy) {
  const store = new Map();
  return ORDER.map(server => {
    const mine = server === 'new' ? 2 : 1;
    const key = policy === 'key' ? `v${mine}` : 'card';
    const found = store.get(key);
    let found_ = found ? `found format ${found}` : 'empty';
    let did, shown, ok = true;
    if (!found) { did = 'built, saved'; store.set(key, mine); shown = '£20'; }
    else if (policy === 'none') {
      did = 'read it';
      if (found === mine) shown = '£20';
      else { shown = mine === 1 ? '£2,000' : 'error'; ok = false; }
      found_ = 'found a card';
    } else if (found === mine) { did = 'hit'; shown = '£20'; }
    else if (policy === 'overwrite') { did = 'refused, built, saved over'; store.set(key, mine); shown = '£20'; }
    else { did = 'refused, built, left it'; shown = '£20'; }
    return { server, key, found: found_, did, shown, ok, built: did.includes('built'), entries: new Map(store) };
  });
}
const RUNS = { none: simulate('none'), overwrite: simulate('overwrite'), leave: simulate('leave'), key: simulate('key') };

function draw(t, variant, small) {
  const runs = RUNS[variant] ?? RUNS.none;
  const now = t * D;
  const W = small ? 440 : 760;
  const O = small ? [80, 80] : [90, 90], N = small ? [80, 220] : [90, 230];
  const C = small ? [320, 170] : [430, 170];
  const LY = small ? 356 : 370, rowH = small ? 52 : 34;
  let s = curve(O, C, -10) + curve(N, C, 10);
  s += server(...O, 'Old server', '--c2') + server(...N, 'New server', '--c1');
  s += text(O[0] + (small ? 0 : 0), O[1] - 42, 'format 1', { size: 15, colour: '--muted' });
  s += text(N[0], N[1] - 42, 'format 2', { size: 15, colour: '--muted' });
  const per = 1.55, start = 0.5;
  const done = runs.filter((_, i) => now >= start + i * per + 1.2).length;
  const state = done ? runs[done - 1].entries : new Map();
  // The cache and its entries as they stand.
  s += `<circle cx="${C[0]}" cy="${C[1]}" r="${small ? 84 : 92}" fill="var(--color-surface)" stroke="var(${state.size ? '--cache' : '--muted'})" stroke-width="1.8"${state.size ? '' : ' stroke-dasharray="3 5"'}/>`;
  s += text(C[0], C[1] - (small ? 98 : 106), 'Cache', { size: 19 });
  const entries = [...state.entries()];
  entries.forEach(([k, f], i) => {
    const label = k === 'card' ? `card… ${SHOW[f]}` : `card:${k}… ${SHOW[f]}`;
    s += chip(C[0], C[1] + (i - (entries.length - 1) / 2) * 38, label, f === 2 ? '--c1' : '--c2', { size: small ? 13 : 14 });
  });
  // Each request: a token from its server to the cache and back.
  runs.forEach((r, i) => {
    const a = start + i * per, P = r.server === 'new' ? N : O, colour = r.server === 'new' ? '--c1' : '--c2';
    s += travel(now, a, a + 0.6, P, C, 'mug', colour, { bend: P === O ? -10 : 10, size: 14 });
    s += pulse(now, a + 0.6, ...C, r.ok ? '--cache' : '--miss', small ? 60 : 66);
    s += travel(now, a + 0.7, a + 1.2, C, P, r.shown, r.ok ? '--cache' : '--miss', { bend: P === O ? -10 : 10, size: 14 });
    if (r.built) s += pulse(now, a + 1.2, ...P, colour, 30);
  });
  // The log, one row per finished request.
  const cols = small ? [16, 64] : [24, 70, 210, 400, 736];
  s += text(cols[0], LY - 24, '#', { size: 15, colour: '--muted', anchor: 'start' });
  if (!small) {
    s += text(cols[1], LY - 24, 'server', { size: 15, colour: '--muted', anchor: 'start' });
    s += text(cols[2], LY - 24, 'found', { size: 15, colour: '--muted', anchor: 'start' });
    s += text(cols[3], LY - 24, 'did', { size: 15, colour: '--muted', anchor: 'start' });
    s += text(cols[4], LY - 24, 'showed', { size: 15, colour: '--muted', anchor: 'end' });
  }
  runs.slice(0, done).forEach((r, i) => {
    const y = LY + i * rowH, c = r.ok ? '--ink' : '--miss';
    s += text(cols[0], y, String(i + 1), { size: 16, anchor: 'start' });
    if (small) {
      s += text(cols[1], y, `${r.server} server · ${r.found}`, { size: 15, anchor: 'start' });
      s += text(cols[1], y + 22, r.did, { size: 15, anchor: 'start', colour: '--muted' });
      s += text(424, y, r.shown, { size: 16, weight: 600, anchor: 'end', colour: r.ok ? '--cache' : '--miss' });
    } else {
      s += text(cols[1], y, r.server, { size: 16, anchor: 'start', colour: r.server === 'new' ? '--c1' : '--c2' });
      s += text(cols[2], y, r.found, { size: 16, anchor: 'start' });
      s += text(cols[3], y, r.did, { size: 16, anchor: 'start' });
      s += text(cols[4], y, r.shown, { size: 16, weight: 600, anchor: 'end', colour: r.ok ? '--cache' : '--miss' });
    }
  });
  const ty = LY + 6 * rowH + (small ? 20 : 26);
  if (done === runs.length) {
    const builds = runs.filter(r => r.built).length, wrong = runs.filter(r => !r.ok).length;
    const msg = wrong ? `${wrong} of 6 wrong` : `6 of 6 right · ${builds} builds`;
    s += text(W / 2, ty, msg, { size: small ? 19 : 21, weight: 600, colour: wrong ? '--miss' : builds <= 2 ? '--cache' : '--ink', opacity: phase(now, start + 5 * per + 1.2, start + 5 * per + 1.8) });
  }
  return svg(s, small, W, ty + 20);
}

const describe = (v, intro) => `${intro} ${RUNS[v].map((r, i) => `${i + 1}: ${r.server} server, ${r.found}, ${r.did}, showed ${r.shown}.`).join(' ')}`;
const alts = {
  none: describe('none', 'Old servers save the price as text in pounds, "20.00"; new servers save whole pence, 2000. Both use one key, and readers do not check the format.') + ' Three of the six requests show £2,000.',
  overwrite: describe('overwrite', 'One key, and each entry carries its format. A reader refuses a format it does not know, builds the card and saves its own format over the entry.') + ' Every answer is right, but five of six requests build the card.',
  leave: describe('leave', 'One key, and a reader refuses a format it does not know, builds the card and leaves the entry in place.') + ' Every answer is right, with four builds; the new servers keep hitting.',
  key: describe('key', 'The format version is in the key: old servers use card:v1 and new servers card:v2.') + ' Every answer is right, with two builds, one in each format.',
};

export const deploy = makeScene({
  title: 'Format versions in a rolling deploy',
  duration: D * 1000,
  defaultVariant: 'none',
  actions: [{ value: 'none', label: 'One key' }, { value: 'overwrite', label: 'Refuse, save over' }, { value: 'leave', label: 'Refuse, leave it' }, { value: 'key', label: 'Version in the key' }],
  draw,
  alt: alts.none,
  altFor: v => alts[v] ?? alts.none,
  textAlternative: `${alts.none} ${alts.overwrite} ${alts.leave} ${alts.key}`,
  caption: 'Six requests for the mug’s card during a deploy, from old servers that store "20.00" and new servers that store 2000. With the version in the key, each format keeps its own entry.',
});

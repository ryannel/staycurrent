// Figure 9: format versions in a rolling deploy. Old servers store the price as text
// in pounds ("20.00", format 1); new servers store whole pence (2000, format 2). Six
// requests for the mug's card arrive from new and old servers, and halfway through the
// copies expire, as every copy does after 30 seconds. Four ways of sharing the cache,
// with what each request found, did and showed. The order plays both halves of the
// one-key story: a new server writes and an old one shows £2,000; later an old server
// writes and a new one fails.
import { chip, chipWidth, curve, disc, makeScene, phase, pulse, server, svg, text, travel } from '../bounce/ink.mjs';

const D = 12;
const ORDER = ['new', 'old', 'new', 'old', 'expire', 'old', 'new'];
const SHOW = { 1: '"20.00"', 2: '2000' };

// Simulate the cache for each policy. Entries map key -> format.
function simulate(policy) {
  const store = new Map();
  return ORDER.map(server => {
    if (server === 'expire') { store.clear(); return { expire: true, entries: new Map() }; }
    const mine = server === 'new' ? 2 : 1;
    const key = policy === 'key' ? `v${mine}` : 'card';
    const found = store.get(key);
    let found_ = found ? `found format ${found}` : 'empty';
    let did, shown, ok = true;
    if (!found) { did = 'built, saved'; store.set(key, mine); shown = '£20'; }
    else if (policy === 'none') {
      if (found === mine) { did = 'hit'; shown = '£20'; }
      else { did = 'read it'; shown = mine === 1 ? '£2,000' : 'error'; ok = false; }
      found_ = 'found a card';
    } else if (found === mine) { did = 'hit'; shown = '£20'; }
    else if (policy === 'overwrite') { did = 'refused, built, saved over'; store.set(key, mine); shown = '£20'; }
    else { did = 'refused, built, left it'; shown = '£20'; }
    return { server, key, found: found_, did, shown, ok, built: did.includes('built'), entries: new Map(store) };
  });
}
const RUNS = { none: simulate('none'), overwrite: simulate('overwrite'), leave: simulate('leave'), key: simulate('key') };
const TALLY = { none: '--miss', overwrite: '--ink', leave: '--ink', key: '--cache' };

function draw(t, variant, small) {
  const runs = RUNS[variant] ?? RUNS.none;
  const now = t * D;
  const W = small ? 440 : 760, size = small ? 17 : 15;
  const O = small ? [70, 80] : [90, 90], N = small ? [70, 236] : [90, 230];
  const C = small ? [300, 158] : [430, 160];
  const R = small ? 104 : 96;
  const LY = small ? 360 : 360, rowH = small ? 54 : 34;
  let s = curve([O[0] + 30, O[1]], [C[0] - R, C[1] - 20], -10) + curve([N[0] + 30, N[1]], [C[0] - R, C[1] + 20], 10);
  s += server(...O, 'Old server', '--c2') + server(...N, 'New server', '--c1');
  s += text(O[0], O[1] - 42, 'stores "20.00"', { size: 15, colour: '--muted' });
  s += text(N[0], N[1] - 42, 'stores 2000', { size: 15, colour: '--muted' });
  const per = 1.45, start = 0.5;
  const doneAt = i => start + i * per + 1.2;
  const done = runs.filter((_, i) => now >= doneAt(i)).length;
  const state = done ? runs[done - 1].entries : new Map();
  // The cache and its entries as they stand.
  s += `<circle cx="${C[0]}" cy="${C[1]}" r="${R}" fill="var(--color-surface)" stroke="var(${state.size ? '--cache' : '--muted'})" stroke-width="1.8"${state.size ? '' : ' stroke-dasharray="3 5"'}/>`;
  s += text(C[0], C[1] - R - 14, 'Cache', { size: 19 });
  const entries = [...state.entries()];
  if (!entries.length && done) s += text(C[0], C[1] + 6, 'empty', { size: 16, colour: '--muted' });
  entries.forEach(([k, f], i) => {
    const label = k === 'card' ? `card… ${SHOW[f]}` : `card:${k}… ${SHOW[f]}`;
    s += chip(C[0], C[1] + (i - (entries.length - 1) / 2) * (size + 22), label, f === 2 ? '--c1' : '--c2', { size });
  });
  // Each request: a token from its server to the edge of the cache and back.
  runs.forEach((r, i) => {
    const a = start + i * per;
    if (r.expire) {
      s += pulse(now, a + 0.6, ...C, '--muted', R - 10, 0.8);
      return;
    }
    const P = r.server === 'new' ? N : O, colour = r.server === 'new' ? '--c1' : '--c2';
    const edge = [C[0] - R - 30, C[1] + (P === O ? -40 : 40)];
    s += travel(now, a, a + 0.6, P, edge, 'mug', colour, { bend: P === O ? -10 : 10, size });
    s += pulse(now, a + 0.6, ...C, r.ok ? '--cache' : '--miss', R - 10);
    s += travel(now, a + 0.7, a + 1.2, edge, P, r.shown, r.ok ? '--cache' : '--miss', { bend: P === O ? -10 : 10, size });
    if (r.built) s += pulse(now, a + 1.2, ...P, colour, 30);
  });
  // The log, one row per finished request, and a row where the copies expired.
  const cols = small ? [16, 52] : [24, 70, 210, 400, 736];
  s += text(cols[0], LY - 26, '#', { size: 15, colour: '--muted', anchor: 'start' });
  if (!small) {
    s += text(cols[1], LY - 26, 'server', { size: 15, colour: '--muted', anchor: 'start' });
    s += text(cols[2], LY - 26, 'found', { size: 15, colour: '--muted', anchor: 'start' });
    s += text(cols[3], LY - 26, 'did', { size: 15, colour: '--muted', anchor: 'start' });
    s += text(cols[4], LY - 26, 'showed', { size: 15, colour: '--muted', anchor: 'end' });
  } else {
    s += text(424, LY - 26, 'showed', { size: 15, colour: '--muted', anchor: 'end' });
  }
  let n = 0;
  runs.slice(0, done).forEach((r, i) => {
    const y = LY + i * rowH;
    if (r.expire) {
      s += text(small ? W / 2 : cols[2], y, '30 seconds on: every copy expires', { size: 16, colour: '--muted', anchor: small ? 'middle' : 'start' });
      return;
    }
    n++;
    const colour = r.server === 'new' ? '--c1' : '--c2';
    s += text(cols[0], y, String(n), { size: 16, anchor: 'start' });
    if (small) {
      s += disc(cols[1] + 5, y - 6, colour, 5) + text(cols[1] + 16, y, `${r.server} · ${r.found}`, { size: 16, anchor: 'start' });
      s += text(cols[1] + 16, y + 24, r.did, { size: 16, anchor: 'start', colour: '--muted' });
      s += text(424, y, r.shown, { size: 17, weight: 600, anchor: 'end', colour: r.ok ? '--cache' : '--miss' });
    } else {
      s += disc(cols[1] + 5, y - 6, colour, 5) + text(cols[1] + 16, y, r.server, { size: 16, anchor: 'start' });
      s += text(cols[2], y, r.found, { size: 16, anchor: 'start' });
      s += text(cols[3], y, r.did, { size: 16, anchor: 'start' });
      s += text(cols[4], y, r.shown, { size: 16, weight: 600, anchor: 'end', colour: r.ok ? '--cache' : '--miss' });
    }
  });
  const ty = LY + runs.length * rowH + (small ? 14 : 22);
  if (done === runs.length) {
    const reqs = runs.filter(r => !r.expire);
    const builds = reqs.filter(r => r.built).length, wrong = reqs.filter(r => !r.ok).length;
    const msg = wrong ? `${wrong} of 6 wrong` : `6 of 6 right · ${builds} builds`;
    s += text(W / 2, ty, msg, { size: small ? 19 : 21, weight: 600, colour: TALLY[variant] ?? '--ink', opacity: phase(now, doneAt(runs.length - 1), doneAt(runs.length - 1) + 0.6) });
  }
  return svg(s, small, W, ty + 20);
}

const describe = v => {
  let n = 0;
  return RUNS[v].map(r => (r.expire ? 'Then every copy expires.' : `${++n}: ${r.server} server, ${r.found}, ${r.did}, showed ${r.shown}.`)).join(' ');
};
const alts = {
  none: `Old servers save the price as text in pounds, "20.00"; new servers save whole pence, 2000. Both use one key, and readers do not check the format. ${describe('none')} Three of the six requests are wrong: two show £2,000 and one fails.`,
  overwrite: `One key, and each entry carries its format. A reader refuses a format it does not know, builds the card and saves its own format over the entry. ${describe('overwrite')} Every answer is right, but every request builds the card.`,
  leave: `One key, and a reader refuses a format it does not know, builds the card and leaves the entry in place. ${describe('leave')} Every answer is right, with five builds; request 3, a new server, hits the new card that was left in place.`,
  key: `The format version is in the key: old servers use card:v1 and new servers card:v2. ${describe('key')} Every answer is right, with four builds: one in each format before the copies expire, and one in each after.`,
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
  caption: 'Six requests for the mug’s card during a deploy, from old servers that store "20.00" and new servers that store 2000. The copies expire halfway through. With one key and no check, each kind of server misreads the other’s entry; with the version in the key, each format keeps an entry of its own.',
});

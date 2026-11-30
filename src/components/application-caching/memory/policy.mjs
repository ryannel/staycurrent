// Figure 8: which keys each Redis policy may evict. Observed on disposable Redis 7.0.15
// (evidence/cache-memory/redis-repair-runs.txt, run D2): 20,000 v1 cards with EX, 18,000 v2
// cards without, counters reset, maxmemory set to current use, then 40,000 more v2 fills
// without EX.
// One cell stands for about 1,000 keys; the drawing rounds the observed counts to cells.
// The counters follow the grid's steps: redis-sequence-run.txt (repair v2) read them after
// every 1,000 fills and found, under volatile-lru, no OOM error until the last v1 card had
// gone, then no further eviction.
import { chip, disc, ease, makeScene, phase, svg, text, fmt } from './ink.mjs';

const FILLS = 40;
const observed = {
  'allkeys-lru': { evicted: 39335, oom: 0, keys: 38665, expires: 689, note: 'Every fill stored; old keys of both kinds evicted', short: 'Every fill stored' },
  'volatile-lru': { evicted: 20000, oom: 19250, keys: 38750, expires: 0, note: 'Every key with an expiry evicted; later fills refused', short: 'Expiring keys evicted; fills refused' },
  noeviction: { evicted: 0, oom: 39819, keys: 38181, expires: 20000, note: 'Nothing evicted; almost every fill refused', short: 'Almost every fill refused' },
};

// Deterministic pseudo-random choices, so every viewer sees the same run.
function rng(seed) { return () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648); }

function simulate(policy) {
  let cells = [...Array(20)].map(() => ({ kind: 'v1' })).concat([...Array(18)].map(() => ({ kind: 'old' })));
  const frames = [cells.map(c => ({ ...c }))], events = [];
  const rand = rng(11);
  // Victim kinds for allkeys-lru, matching the observed survivors: about 1 v1, 10 old v2, 28 new.
  const quota = { v1: 19, old: 8, new: 12 };
  for (let k = 0; k < FILLS; k++) {
    let ev;
    if (policy === 'noeviction') ev = { refused: true };
    else if (policy === 'volatile-lru') {
      const i = cells.findIndex(c => c.kind === 'v1');
      if (k === 20) { cells.push({ kind: 'new' }); ev = { slot: cells.length - 1 }; }
      else if (i < 0) ev = { refused: true };
      else { ev = { slot: i, victim: 'v1' }; cells[i] = { kind: 'new' }; }
    } else {
      if (k === 20) { cells.push({ kind: 'new' }); ev = { slot: cells.length - 1 }; }
      else {
        const kinds = Object.keys(quota).filter(q => quota[q] > 0 && cells.some(c => c.kind === q && !c.just));
        const kind = kinds[Math.floor(rand() * kinds.length)];
        quota[kind]--;
        const options = cells.map((c, i) => [c, i]).filter(([c]) => c.kind === kind && !c.just);
        const [, i] = options[Math.floor(rand() * options.length)];
        ev = { slot: i, victim: kind };
        cells[i] = { kind: 'new' };
      }
    }
    cells.forEach(c => delete c.just);
    if (ev.slot !== undefined) cells[ev.slot].just = true;
    events.push(ev);
    frames.push(cells.map(c => ({ kind: c.kind })));
  }
  return { frames, events };
}
const runs = Object.fromEntries(Object.keys(observed).map(p => [p, simulate(p)]));
// Counters at a point in the run, from the drawn steps, scaled to the observed totals.
function counters(run, obs, pos) {
  const k = Math.floor(pos), p = pos - k;
  const count = test => run.events.reduce((n, e, i) => n + (test(e) ? (i < k ? 1 : i === k ? p : 0) : 0), 0);
  const all = test => run.events.filter(test).length || 1;
  const evict = e => e.victim !== undefined, refuse = e => e.refused;
  return { evicted: obs.evicted * count(evict) / all(evict), oom: obs.oom * count(refuse) / all(refuse) };
}

function draw(t, policy, small) {
  const run = runs[policy] ?? runs['volatile-lru'], obs = observed[policy] ?? observed['volatile-lru'];
  const W = small ? 440 : 760, H = small ? 690 : 500;
  const pos = ease(phase(t, 0.04, 0.88)) * FILLS, k = Math.min(FILLS, Math.floor(pos)), p = pos - k;
  const frame = run.frames[k];
  const cw = small ? 37 : 42, ch = 34, gx = small ? 35 : 40, gy = small ? 220 : 90;
  const cell = i => [gx + (i % 10) * cw, gy + Math.floor(i / 10) * (ch + 8)];
  let s = '';
  if (small) s += text(gx, 30, 'Redis at its memory limit', { size: 19, weight: 600, anchor: 'start' }) + text(gx, 56, policy, { size: 19, weight: 600, anchor: 'start' });
  else s += text(gx, gy - 22, `Redis at its memory limit · ${policy}`, { size: 19, weight: 600, anchor: 'start' });
  for (let i = 0; i < 40; i++) {
    const [x, y] = cell(i), c = frame[i];
    if (!c) { s += `<rect x="${x + 2}" y="${y}" width="${cw - 4}" height="${ch}" rx="5" fill="none" stroke="var(--line)" stroke-dasharray="3 4"/>`; continue; }
    s += `<rect x="${x + 2}" y="${y}" width="${cw - 4}" height="${ch}" rx="5" ${c.kind === 'new' ? 'fill="var(--color-surface)" stroke="var(--c0)" stroke-width="2.4"' : `fill="var(${c.kind === 'v1' ? '--c1' : '--c0'})"`}/>`;
    if (c.kind === 'v1') s += `<text x="${x + cw / 2}" y="${y + 23}" text-anchor="middle" fill="var(--color-surface)" style="font:600 15px var(--font-sans)">EX</text>`;
  }
  // The incoming fill, landing in its slot or refused.
  const src = small ? [W - 100, 124] : [W - 120, 150];
  s += text(src[0], src[1] - 34, k < FILLS ? `${fmt((FILLS - k) * 1000)} fills to come` : 'all fills sent', { size: 18, weight: 600 });
  s += text(src[0], src[1] + 44, 'v2, no expiry', { size: 17, colour: '--muted' });
  if (k < FILLS) s += disc(src[0], src[1], '--c0', 12);
  const ev = run.events[k];
  if (ev && k < FILLS) {
    if (ev.refused) {
      const q = phase(p, 0, 1), x = src[0] - (small ? 90 : 120) * Math.sin(Math.PI * q), y = src[1] + (small ? 0 : 0);
      s += disc(x, y, '--miss', 10);
      if (q > 0.3) s += text(src[0], src[1] + 72, 'OOM: refused', { size: 18, weight: 600, colour: '--miss' });
    } else {
      const [tx, ty] = cell(ev.slot), q = ease(p);
      s += disc(src[0] + (tx + cw / 2 - src[0]) * q, src[1] + (ty + ch / 2 - src[1]) * q, '--c0', 10);
    }
  }
  // Legend and counters.
  const ly = gy + 4 * (ch + 8) + 22;
  s += `<rect x="${gx}" y="${ly - 14}" width="22" height="16" rx="3" fill="var(--c1)"/>` + text(gx + 30, ly, 'v1 card, has an expiry', { size: 17, anchor: 'start' });
  const l2 = small ? [gx, ly + 26] : [gx + 250, ly];
  s += `<rect x="${l2[0]}" y="${l2[1] - 14}" width="22" height="16" rx="3" fill="var(--c0)"/>` + text(l2[0] + 30, l2[1], 'v2 card, no expiry', { size: 17, anchor: 'start' });
  const l3 = small ? [gx, ly + 52] : [gx + 470, ly];
  s += `<rect x="${l3[0] + 1}" y="${l3[1] - 13}" width="20" height="14" rx="3" fill="var(--color-surface)" stroke="var(--c0)" stroke-width="2.4"/>` + text(l3[0] + 30, l3[1], 'written during the run', { size: 17, anchor: 'start' });
  s += text(gx, (small ? ly + 52 : ly) + 26, 'Each cell stands for about 1,000 keys', { size: 16, colour: '--muted', anchor: 'start' });
  const done = t >= 0.9;
  const shown = done ? obs : counters(run, obs, Math.min(FILLS, pos));
  const cy = (small ? ly + 52 : ly) + 74;
  const col2 = small ? gx : gx + 300;
  s += text(gx, cy, `evicted_keys: ${fmt(shown.evicted)}`, { size: 19, weight: 600, anchor: 'start', colour: '--ink' });
  s += text(col2, small ? cy + 32 : cy, `errorstat_OOM: ${fmt(shown.oom)}`, { size: 19, weight: 600, anchor: 'start', colour: shown.oom ? '--miss' : '--ink' });
  if (done) {
    s += text(gx, (small ? cy + 64 : cy + 32), `keys=${fmt(obs.keys)}, expires=${fmt(obs.expires)}`, { size: 18, anchor: 'start', colour: '--muted' });
    if (policy === 'allkeys-lru') s += text(gx, (small ? cy + 92 : cy + 60), small ? 'Survivors: Redis samples, so LRU is approximate' : 'Survivors: Redis samples its candidates, so its LRU is approximate', { size: small ? 16 : 18, anchor: 'start', colour: '--muted' });
    s += chip(W / 2, H - 26, small ? obs.short : obs.note, policy === 'allkeys-lru' ? '--cache' : '--miss', { size: small ? 16 : 19 });
  }
  return svg(s, small, W, H);
}

const alt = {
  'volatile-lru': 'Under volatile-lru, Redis may evict only keys with an expiry. Incoming v2 fills evict v1 cards until all 20,000 are gone. After that there is nothing it may evict, and 19,250 of the 40,000 fills are refused with OOM errors. No key has an expiry left.',
  'allkeys-lru': 'Under allkeys-lru, every key is a candidate. All 40,000 fills are stored, and about 39,300 older keys of both kinds are evicted. Because Redis samples candidates, some of the oldest cards survive.',
  noeviction: 'Under noeviction, nothing is evicted, and almost all of the 40,000 fills are refused with OOM errors.',
};

export const policy = makeScene({
  title: 'Which keys a policy may evict',
  duration: 9000,
  defaultVariant: 'volatile-lru',
  actions: Object.keys(observed).map(value => ({ value, label: value })),
  draw,
  alt: alt['volatile-lru'],
  altFor: v => alt[v] ?? alt['volatile-lru'],
  textAlternative: 'A Redis 7.0.15 instance at its memory limit holds 20,000 v1 cards with an expiry and 18,000 v2 cards without. Then 40,000 more v2 fills arrive, also without an expiry. Under volatile-lru, the fills evict every v1 card (evicted_keys 20,000); 20,750 fills are stored and 19,250 fail with OOM, and the keyspace reports keys=38,750, expires=0. Under allkeys-lru, all fills succeed and 39,335 keys are evicted; about 700 v1 and 9,700 of the older v2 cards survive because Redis samples candidates. Under noeviction, 39,819 fills fail and nothing is evicted.',
  caption: 'Observed on a disposable Redis 7.0.15 at its memory limit, as 40,000 v2 card fills without an expiry arrive. Each tab is a separate run with the same keys and fills.',
});

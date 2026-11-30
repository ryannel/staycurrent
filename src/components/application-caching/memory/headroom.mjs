// Figure 4: maxmemory bounds the counted data, not the process.
// Observed on disposable Redis 7.0.15 (evidence/cache-memory/redis-memory-runs.txt, run F):
// a primary with maxmemory 80mb and allkeys-lru, full of 1,000-byte cards; its replica was
// stopped (SIGSTOP) while 100,000 more cards were written, then resumed.
import { axis, chip, ease, makeScene, path, phase, svg, text } from './ink.mjs';

const MiB = 2 ** 20, LIMIT = 128;
const runs = {
  before: { label: 'Replica keeping up', counted: 82967376 / MiB, buffer: 0, rss: 92610560 / MiB, note: 'The process sits a little above its data', short: 'Process a little above its data' },
  stalled: { label: 'Replica stalled', counted: (190761168 - 106880320) / MiB, buffer: 106880320 / MiB, rss: 222633984 / MiB, note: 'Data at the limit, yet a 128 MiB container would kill the process', short: 'A 128 MiB container would kill it' },
  after: { label: 'Replica caught up', counted: (83876648 - 33976) / MiB, buffer: 33976 / MiB, rss: 154734592 / MiB, note: 'Buffer gone; the allocator keeps 68 MiB, still over the container', short: 'Allocator keeps 68 MiB more' },
};
const from = { before: { counted: 0, buffer: 0, rss: 0 }, stalled: runs.before, after: runs.stalled };
const lerp = (a, b, p) => a + (b - a) * p;

function draw(t, variant, small) {
  const v = runs[variant] ?? runs.stalled, f = from[variant] ?? runs.before;
  const W = small ? 440 : 760, H = small ? 520 : 420, MAX = 230;
  const X0 = small ? 30 : 60, X1 = small ? 410 : 720, x = m => X0 + (X1 - X0) * m / MAX;
  const p = ease(phase(t, 0.08, 0.75));
  const counted = lerp(f.counted, v.counted, p), buffer = lerp(f.buffer, v.buffer, p), rss = lerp(f.rss, v.rss, p);
  const used = counted + buffer;
  let s = '';
  const top = small ? 150 : 110;
  s += path(`M${x(80)} ${top - 50}V${top + 36}`, { colour: '--ink', width: 1.6, dash: '6 5' });
  s += text(x(80) + 8, top - 58, 'maxmemory 80 MiB', { size: 18, weight: 600, anchor: 'start' });
  // used_memory: counted data plus the replica's output buffer, which eviction ignores.
  s += text(X0, top - 12, 'used_memory', { size: 19, weight: 600, anchor: 'start' });
  s += `<rect x="${X0}" y="${top}" width="${(x(counted) - X0).toFixed(1)}" height="30" rx="4" fill="var(--cache)"/>`;
  if (buffer > 0.5) s += `<rect x="${x(counted).toFixed(1)}" y="${top}" width="${(x(used) - x(counted)).toFixed(1)}" height="30" rx="4" fill="var(--miss)"/>`;
  const ul = x(used) + 80 > X1;
  s += text(ul ? x(used) - 8 : x(used) + 8, top + 22, `${Math.round(used)} MiB`, { size: 19, weight: 600, anchor: ul ? 'end' : 'start' });
  // Legend under the bar.
  const ly = top + 62;
  s += `<rect x="${X0}" y="${ly - 12}" width="14" height="14" rx="3" fill="var(--cache)"/>` + text(X0 + 22, ly, 'data counted for eviction', { size: 17, anchor: 'start' });
  const lx2 = small ? X0 : X0 + 280, ly2 = small ? ly + 28 : ly;
  s += `<rect x="${lx2}" y="${ly2 - 12}" width="14" height="14" rx="3" fill="var(--miss)"/>` + text(lx2 + 22, ly2, 'replica output buffer, not counted', { size: 17, anchor: 'start' });
  // Resident memory as the operating system sees it.
  const ry = (small ? ly2 : ly) + 66;
  s += text(X0, ry - 12, small ? 'Resident (RSS)' : 'Resident memory (RSS)', { size: 19, weight: 600, anchor: 'start' });
  s += path(`M${x(80)} ${ry - 6}V${ry + 36}`, { colour: '--ink', width: 1.6, dash: '6 5' });
  s += `<rect x="${X0}" y="${ry}" width="${(x(rss) - X0).toFixed(1)}" height="30" rx="4" fill="var(--color-surface)" stroke="var(--ink)" stroke-width="1.8"/>`;
  // A container limit, for comparison: resident memory beyond it is what the kernel kills for.
  if (rss > LIMIT) s += `<rect x="${x(LIMIT).toFixed(1)}" y="${ry}" width="${(x(rss) - x(LIMIT)).toFixed(1)}" height="30" rx="4" fill="var(--color-surface)" stroke="var(--miss)" stroke-width="3"/>`;
  s += path(`M${x(LIMIT)} ${ry - 26}V${ry + 40}`, { colour: '--miss', width: 2 });
  s += text(x(LIMIT) + 8, ry - 12, small ? 'container 128 MiB' : 'container limit 128 MiB', { size: 17, weight: 600, colour: '--miss', anchor: 'start' });
  const rl = `${Math.round(rss)} MiB`, inside = x(rss) + 80 > X1;
  s += text(inside ? x(rss) - 8 : x(rss) + 8, ry + 22, rl, { size: 19, weight: 600, anchor: inside ? 'end' : 'start' });
  s += axis(X0, X1, ry + 64, small ? [0, 100, 200] : [0, 50, 100, 150, 200], x, m => `${m} MiB`, { size: 17 });
  if (t >= 0.8) s += chip(W / 2, H - 26, small ? v.short : v.note, rss > LIMIT ? '--miss' : '--ink', { size: small ? 16 : 19 });
  return svg(s, small, W, H);
}

const alt = {
  before: 'With the replica keeping up, used_memory is about 79 MiB, just under the 80 MiB maxmemory, and resident memory is about 88 MiB.',
  stalled: 'With the replica stalled, Redis keeps its counted data at the 80 MiB limit by evicting, but the replica’s output buffer grows to about 102 MiB outside that count. used_memory reaches about 182 MiB and resident memory about 212 MiB, 2.7 times maxmemory and well past a 128 MiB container limit, where the kernel would kill the process.',
  after: 'After the replica catches up, the buffer drains and used_memory returns to 80 MiB, but resident memory stays at about 148 MiB, still above a 128 MiB container limit, because the allocator keeps memory it has freed.',
};

export const headroom = makeScene({
  title: 'maxmemory does not bound the process',
  duration: 6000,
  defaultVariant: 'stalled',
  actions: Object.entries(runs).map(([value, r]) => ({ value, label: r.label })),
  draw,
  alt: alt.stalled,
  altFor: v => alt[v] ?? alt.stalled,
  textAlternative: 'A disposable Redis 7.0.15 primary had maxmemory 80 MiB and the allkeys-lru policy. With its replica keeping up, used_memory was about 79 MiB and resident memory about 88 MiB. With the replica stopped while 100,000 more cards were written, Redis evicted one old card for each new one and kept its counted data at 80 MiB, but the replica output buffer grew to about 102 MiB, which eviction does not count. used_memory reached about 182 MiB and resident memory about 212 MiB. After the replica resumed, used_memory fell to 80 MiB, while resident memory stayed at about 148 MiB. In a container limited to 128 MiB, the kernel would have killed the process during the stall, while its data was within maxmemory.',
  caption: 'Observed on a disposable Redis 7.0.15 primary with maxmemory 80 MiB, while its replica was paused and 100,000 more cards were written. Eviction keeps the counted data at the limit; the process grows past it. The run had no container; a 128 MiB container limit is drawn for comparison.',
});

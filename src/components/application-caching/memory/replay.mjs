// Figure 6: the eighteen-request replay under different admission and eviction rules.
// Invented trace and costs from model.mjs: cards 1 KiB, the catalogue page 3 KiB; a read
// costs 2 work units, the bowl 12, the catalogue page 20. Sequential, no expiry or updates.
import { replay, trace } from './model.mjs';
import { chip, disc, ease, makeScene, path, phase, ringDot, svg, text } from './ink.mjs';

export const names = { P7: 'Mug', P3: 'Jug', P8: 'Spoon', P9: 'Bowl', P40: 'Vase', Q: 'Catalogue' };
const colour = { P7: '--c0', P3: '--c1', P8: '--c2', P9: '--c3', P40: '--muted', Q: '--muted' };
const variants = {
  lru3: { label: 'LRU', options: { policy: 'lru', capacity: 3, maxEntry: 3 } },
  lru1: { label: 'LRU, 1 KiB limit', options: { policy: 'lru', capacity: 3, maxEntry: 1 } },
  lfu: { label: 'LFU, 1 KiB limit', options: { policy: 'lfu', capacity: 3, maxEntry: 1 } },
  second: { label: 'Second request', options: { policy: 'second', capacity: 3, maxEntry: 1 } },
  lru2: { label: '2 KiB budget', options: { policy: 'lru', capacity: 2, maxEntry: 1 } },
};
const runs = Object.fromEntries(Object.entries(variants).map(([k, v]) => [k, replay(v.options)]));

function draw(t, variant, small) {
  const v = variants[variant] ?? variants.lru3, run = runs[variant] ?? runs.lru3, cap = v.options.capacity;
  const W = small ? 440 : 760, H = small ? 600 : 560;
  const steps = trace.length, pos = t * (steps + 0.6), n = Math.min(steps, Math.floor(pos)), p = Math.min(1, pos - n);
  // Show the state after request n; animate request n+1 arriving.
  const step = run[n], next = n < steps ? run[n + 1] : null;
  let s = '';
  const rx = i => small ? 30 + i * 22.4 : 42 + i * 39.8, ry = 40;
  trace.forEach((r, i) => {
    const done = i < n || (i === n && p > 0.5), current = i === n && n < steps;
    const rad = r.id === 'Q' ? (small ? 9 : 11) : (small ? 6.5 : 8);
    s += done || current ? disc(rx(i), ry, colour[r.id], current ? rad + 3 : rad) : ringDot(rx(i), ry, '--line', rad);
  });
  s += path(`M${rx(0)} ${ry + 22}H${rx(5)}`, { colour: '--line', width: 1.2 }) + path(`M${rx(6)} ${ry + 22}H${rx(7)}`, { colour: '--line', width: 1.2 })
    + path(`M${rx(8)} ${ry + 22}H${rx(9)}`, { colour: '--line', width: 1.2 }) + path(`M${rx(10)} ${ry + 22}H${rx(17)}`, { colour: '--line', width: 1.2 });
  // The event line.
  let event = 'Eighteen requests served';
  if (next) {
    const id = next.request.id, nm = names[id];
    event = next.hit ? `${nm}: hit` : next.skipped > step.skipped ? `${nm}: miss, returned without storing` : `${nm}: miss${next.removed.length ? `, evicts ${next.removed.map(r => names[r]).join(' and ')}` : ', stored'}`;
  }
  s += text(W / 2, small ? 100 : 96, event, { size: small ? 19 : 21, weight: 600, colour: next ? (next.hit ? '--cache' : '--miss') : '--ink' });
  // Cache contents, widths proportional to charged KiB.
  const bx = small ? 30 : 40, bw = W - 2 * bx, by = small ? 150 : 140, unit = bw / cap;
  s += text(bx, by - 12, `Cache · ${cap} KiB`, { size: 18, colour: '--muted', anchor: 'start' });
  s += `<rect x="${bx}" y="${by}" width="${bw}" height="58" rx="10" fill="var(--color-surface)" stroke="var(--cache)" stroke-width="1.8"/>`;
  const shown = next && p > 0.6 ? next : step;
  const leaving = next && p <= 0.6 ? new Set(next.removed) : new Set();
  let ox = bx;
  for (const e of shown.residents) {
    const w = unit * e.size, fade = leaving.has(e.id) ? 1 - ease(phase(p, 0.25, 0.6)) : 1;
    const fresh = next && shown === next && !step.residents.some(o => o.id === e.id) ? ease(phase(p, 0.6, 0.9)) : 1;
    const o = Math.min(fade, fresh);
    s += `<g opacity="${o.toFixed(2)}"><rect x="${(ox + 4).toFixed(1)}" y="${by + 6}" width="${(w - 8).toFixed(1)}" height="46" rx="7" fill="var(--color-surface)" stroke="var(${colour[e.id]})" stroke-width="2.2"/>`;
    s += text(ox + w / 2, by + 36, `${names[e.id]} · ${e.size} KiB`, { size: small && w < 140 ? 16 : 18, weight: 600 }) + '</g>';
    if (next && next.hit && next.request.id === e.id && p < 0.7) s += `<rect x="${(ox + 1).toFixed(1)}" y="${by + 3}" width="${(w - 2).toFixed(1)}" height="52" rx="9" fill="none" stroke="var(--cache)" stroke-width="3" opacity="${Math.sin(Math.PI * phase(p, 0, 0.7)).toFixed(2)}"/>`;
    ox += w;
  }
  // Totals, then the work each answer saved.
  const st = next && p > 0.6 ? next : step;
  const cy = by + (small ? 106 : 104);
  s += chip(W / 2, cy, `${st.reads} source ${st.reads === 1 ? 'read' : 'reads'} · ${st.hits} ${st.hits === 1 ? 'hit' : 'hits'} · ${st.saved} of 94 units saved`, '--ink', { size: small ? 16 : 19 });
  const saved = {}, hits = {};
  run.slice(1, run.indexOf(st) + 1).forEach(r => { if (r.hit) { saved[r.request.id] = (saved[r.request.id] ?? 0) + r.request.cost; hits[r.request.id] = (hits[r.request.id] ?? 0) + 1; } });
  const wy = cy + (small ? 56 : 58);
  s += text(bx, wy, 'Work saved by each answer', { size: 18, colour: '--muted', anchor: 'start' });
  const nx = bx, barX = small ? bx + 150 : bx + 270, scale = (small ? 140 : 330) / 36;
  [['P7', 2], ['P3', 2], ['P8', 2], ['P9', 12], ['P40', 2], ['Q', 20]].forEach(([id, cost], i) => {
    const y = wy + 34 + i * (small ? 34 : 33);
    s += disc(nx + 8, y - 6, colour[id], 7);
    s += text(nx + 24, y, small ? names[id] : `${names[id]} · ${cost} a read`, { size: 17, anchor: 'start' });
    const val = saved[id] ?? 0;
    if (val) s += `<rect x="${barX}" y="${y - 15}" width="${(val * scale).toFixed(1)}" height="14" rx="7" fill="var(${colour[id] === '--muted' ? '--muted' : colour[id]})"/>`;
    s += text(barX + val * scale + 8, y, val ? `${val} (${hits[id]} ${hits[id] === 1 ? 'hit' : 'hits'})` : '0', { size: 17, anchor: 'start', colour: val ? '--ink' : '--muted' });
  });
  return svg(s, small, W, H);
}

const outcome = Object.fromEntries(Object.entries(runs).map(([k, r]) => [k, r.at(-1)]));
const desc = {
  lru3: 'Least recently used, 3 KiB, no size limit. The catalogue page evicts the mug and jug; the vase evicts the catalogue page; the returning mug and jug miss.',
  lru1: 'Least recently used with a 1 KiB entry limit. The catalogue page is returned without being stored, so the mug and jug survive the browse.',
  lfu: 'Least frequently used without decay, with the 1 KiB limit. The old favourites keep their counts and their places; the spoon and bowl evict each other.',
  second: 'Second-request admission, then LRU. One-off answers never enter; the spoon and bowl miss twice before they are kept.',
  lru2: 'LRU with the 1 KiB limit and only 2 KiB. The vase pushes out a favourite, and the returning cards miss.',
};
const altFor = v => `${desc[v] ?? desc.lru3} Result: ${outcome[v]?.reads} source reads, ${outcome[v]?.hits} hits, ${outcome[v]?.saved} of 94 work units saved.`;

export const replayScene = makeScene({
  title: 'Which answers keep their place',
  duration: 19000,
  defaultVariant: 'lru3',
  actions: Object.entries(variants).map(([value, v]) => ({ value, label: v.label })),
  draw,
  alt: altFor('lru3'),
  altFor,
  textAlternative: 'Eighteen requests arrive in order: mug, jug, mug, jug, mug, jug; a catalogue page and the vase; mug and jug again; then spoon, bowl, spoon, bowl, spoon, bowl, spoon, bowl. Cards are charged 1 KiB and the catalogue page 3 KiB. A read costs 2 work units, the bowl 12 and the catalogue page 20, so the requests cost 94 units without a cache. With a 3 KiB cache: LRU without a size limit saves 50 units from 10 hits; LRU with a 1 KiB limit saves 54 from 12 hits; LFU without decay saves 12 from 6 hits; second-request admission saves 36 from 8 hits. With only 2 KiB, LRU with the limit saves 50 from 10 hits. Under LRU with the limit, the mug and jug save 12 units from 6 hits while the bowl alone saves 36 from 3.',
  caption: 'An invented trace of eighteen requests through a small cache. Each tab changes one rule; the requests, sizes and source costs stay the same.',
});

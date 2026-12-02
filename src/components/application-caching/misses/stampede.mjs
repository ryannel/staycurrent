// How large a stampede grows: the miss window (window), fill time under load (slowdown),
// and where the misses land among twenty servers (servers).
import { axis, balancer, bar, chip, database, disc, makeScene, path, phase, pulse, server, svg, text, travelDisc } from '../bounce/ink.mjs';
import { rng } from './model.mjs';

const outcome = (now, at, W, H, lines, small) => now >= at ? text(W / 2, H - 18, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 }) : '';
const fmt = n => n.toLocaleString('en-GB');

// ---- The miss window ---------------------------------------------------------------
// Arrivals spaced evenly at `rate` a second; the first fill takes `fill` ms plus a 0.4 ms
// lookup, and every arrival inside that window misses. Dots stack in bins of span/20.
const windows = {
  mug: { rate: 250, fill: 20, span: 40, ticks: [0, 10, 20, 30, 40] },
  sale: { rate: 2500, fill: 20, span: 40, ticks: [0, 10, 20, 30, 40] },
  slow: { rate: 250, fill: 200, span: 400, ticks: [0, 100, 200, 300, 400] },
};
const WD = 10;
function drawWindow(t, variant, small) {
  const v = windows[variant] ?? windows.mug;
  const now = t * WD;
  const ms = Math.min(v.span, Math.max(0, (now - 0.6) / 7.4 * v.span));
  const W = small ? 440 : 760;
  const X0 = small ? 30 : 150, X1 = small ? 410 : 720;
  const x = f => X0 + (X1 - X0) * f / v.span;
  const fillY = small ? 92 : 70, base = small ? 300 : 250, H = base + (small ? 140 : 120);
  const win = v.fill + 0.4, bin = v.span / 20, gap = 1000 / v.rate;
  const r = small ? 6 : 6.5, step = small ? 15 : 15;
  let s = '';
  // The first fill.
  s += text(small ? X0 : X0 - 20, small ? fillY - 26 : fillY + 6, 'First fill', { size: 17, colour: '--muted', anchor: small ? 'start' : 'end' });
  s += path(`M${X0} ${fillY}H${X1}`, { colour: '--line', width: 1, opacity: 0.5 });
  s += bar(x(0.4), x(Math.min(ms, win)), fillY, '--db', 10);
  if (ms >= win) s += chip(x(win), fillY, 'card saved', '--cache', { size: small ? 16 : 15, anchor: 'start' }) + pulse(now, 0.6 + win / v.span * 7.4, x(win), fillY, '--cache', 10);
  // The window, shaded behind the misses.
  const shade = Math.min(ms, win);
  if (shade > 0) s += `<rect x="${x(0)}" y="${fillY + 26}" width="${(x(shade) - x(0)).toFixed(1)}" height="${base - fillY - 26}" fill="var(--miss)" opacity="0.08"/>`;
  s += text(small ? X0 : X0 - 20, small ? base - 12 * step - 0 : base - 30, 'Requests', { size: 17, colour: '--muted', anchor: small ? 'start' : 'end' });
  // Arrivals.
  const counts = {};
  let misses = 0, hits = 0;
  for (let i = 0; (i + 0.5) * gap < v.span - 1e-9; i++) {
    const a = (i + 0.5) * gap;
    if (a > ms) break;
    const b = Math.floor(a / bin + 1e-9), k = counts[b] ?? 0; counts[b] = k + 1;
    const miss = a < win;
    if (miss) misses++; else hits++;
    s += disc(x(a), base - 14 - k * step, miss ? '--miss' : '--cache', r);
  }
  s += axis(X0, X1, base, v.ticks, x, val => val ? `${val} ms` : '0', { size: small ? 16 : 16 });
  // Running count.
  s += text(X1, small ? 34 : 30, `missed so far: ${misses}`, { size: small ? 18 : 18, weight: 600, colour: '--miss', anchor: 'end' });
  if (ms >= win) s += text(x(win) + 6, fillY + 50, `window ${win} ms`, { size: 16, colour: '--miss', anchor: 'start' });
  const lines = {
    mug: ['250 a second × 20.4 ms ≈ 5 misses', '250/s × 20.4 ms ≈ 5 misses'],
    sale: ['2,500 a second × 20.4 ms ≈ 51 misses', '2,500/s × 20.4 ms ≈ 51 misses'],
    slow: ['250 a second × 200.4 ms ≈ 50 misses', '250/s × 200.4 ms ≈ 50 misses'],
  };
  s += outcome(now, 8.4, W, H, lines[variant] ?? lines.mug, small);
  return svg(s, small, W, H);
}
const windowAlts = {
  mug: 'The mug’s card expires at 0 ms and the first fill takes about 20 ms. Requests arrive every 4 ms. The five that arrive before the card is saved miss; the five after it hit.',
  sale: 'During a sale, requests arrive every 0.4 ms. The first fill still takes about 20 ms, so about 51 requests arrive and miss before the card is saved; those after it hit.',
  slow: 'At the usual 250 a second, but with a fill that takes 200 ms, about 50 requests arrive and miss before the card is saved; those after it hit.',
};
export const missWindow = makeScene({
  title: 'The miss window',
  duration: WD * 1000,
  defaultVariant: 'mug',
  actions: [{ value: 'mug', label: 'The mug' }, { value: 'sale', label: 'A sale' }, { value: 'slow', label: 'A slow fill' }],
  draw: drawWindow,
  alt: windowAlts.mug,
  altFor: v => windowAlts[v] ?? windowAlts.mug,
  textAlternative: `The mug: ${windowAlts.mug} A sale: ${windowAlts.sale} A slow fill: ${windowAlts.slow} In each case the number of misses is the arrival rate multiplied by the window.`,
  caption: 'Every request that arrives between the expiry and the saved card misses. The crowd is the arrival rate multiplied by that window, so it grows with traffic and with fill time alike.',
});

// ---- Fill time under load (observed) -------------------------------------------------
// Medians from evidence/lab-output.txt, section 1 (1 December 2026, four processors).
export const SLOWDOWN = [[1, 20.9], [2, 21.9], [4, 37.1], [8, 52.1], [16, 109.2], [32, 177.9], [64, 309.9]];
const SD = 9;
function drawSlowdown(t, variant, small) {
  const now = t * SD;
  const W = small ? 440 : 760;
  const X0 = small ? 64 : 120, X1 = small ? 420 : 700;
  const top = small ? 96 : 60, base = small ? 400 : 330, H = base + (small ? 130 : 116);
  const max = 320;
  const y = ms => base - (base - top) * ms / max;
  const slot = (X1 - X0) / SLOWDOWN.length, bw = slot * 0.56;
  let s = '';
  s += path(`M${X0} ${base}H${X1}`, { colour: '--muted', width: 1.2 }) + path(`M${X0} ${top - 8}V${base}`, { colour: '--muted', width: 1.2 });
  for (const v of [0, 100, 200, 300]) {
    s += path(`M${X0 - 6} ${y(v)}H${X0}`, { colour: '--muted', width: 1.2 });
    s += text(X0 - 10, y(v) + 6, v ? `${v} ms` : '0', { size: small ? 15 : 16, colour: '--muted', anchor: 'end' });
  }
  s += text(X0, top - (small ? 52 : 26), small ? 'time per build (median)' : 'time for each build, median of three rounds', { size: small ? 16 : 16, colour: '--muted', anchor: 'start' });
  // Four processors: past four at once, builds take turns.
  const cpuX = X0 + slot * 3;
  s += path(`M${cpuX} ${top - 4}V${base}`, { colour: '--muted', width: 1.2, dash: '4 5' });
  s += text(cpuX + 6, top + 14, small ? '4 processors' : 'four processors', { size: small ? 15 : 16, colour: '--muted', anchor: 'start' });
  s += path(`M${X0} ${y(20.9)}H${X1}`, { colour: '--cache', width: 1.2, dash: '2 5' });
  s += text(X1, top - 26, small ? '···· alone: 21 ms' : '···· one build alone: 21 ms', { size: small ? 15 : 16, colour: '--cache', anchor: 'end' });
  SLOWDOWN.forEach(([n, ms], i) => {
    const p = phase(now, 0.6 + i * 0.9, 1.4 + i * 0.9);
    const cx = X0 + slot * (i + 0.5);
    s += text(cx, base + 26, String(n), { size: small ? 16 : 17, colour: '--muted' });
    if (p <= 0) return;
    const h = ms * p;
    // Every bar is a build, so every bar is the database's colour: slow is not a miss.
    s += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${y(h).toFixed(1)}" width="${bw.toFixed(1)}" height="${(base - y(h)).toFixed(1)}" rx="3" fill="var(--db)"/>`;
    if (p >= 1) s += text(cx, y(ms) - 8, `${Math.round(ms)}`, { size: small ? 15 : 17, weight: 600 });
  });
  s += text((X0 + X1) / 2, base + 54, 'builds running at once', { size: small ? 16 : 16, colour: '--muted' });
  s += outcome(now, 7.4, W, H, ['Past four at once, every build waits its turn', 'Past four at once, builds queue'], small);
  return svg(s, small, W, H);
}
export const slowdown = makeScene({
  title: 'Fill time under load',
  duration: SD * 1000,
  draw: drawSlowdown,
  alt: 'A bar chart of how long each 20 ms build took on the test machine with several running at once: 21 ms alone, 22 ms with two, 37 with four, 52 with eight, 109 with sixteen, 178 with thirty-two and 310 with sixty-four.',
  textAlternative: 'Measured on a test machine with four processors, a build that takes about 21 ms on its own took a median of 22 ms with two running at once, 37 ms with four, 52 ms with eight, 109 ms with sixteen, 178 ms with thirty-two and 310 ms with sixty-four. Beyond the number of processors, builds take turns and each one takes longer.',
  caption: 'The same 20 ms build on the test machine, with more and more running at once. Beyond its four processors, each build waits its turn, so a bigger crowd makes every fill slower and the window wider.',
});

// ---- Where the misses land ------------------------------------------------------------
// Misses spread at random among twenty servers; each server that receives any shares
// them down to one database read. Seeds picked so the counts match the test machine's
// typical result (five servers for five misses; eighteen for fifty-one).
function spread(n, seed) {
  const r = rng(seed), per = new Array(20).fill(0), order = [];
  for (let i = 0; i < n; i++) { const k = Math.floor(r() * 20); per[k]++; order.push(k); }
  return { per, order };
}
const landings = { mug: { n: 5, ...spread(5, 2) }, sale: { n: 51, ...spread(51, 1) } };
const SV = 10;
function drawServers(t, variant, small) {
  const v = landings[variant] ?? landings.mug;
  const now = t * SV;
  const W = small ? 440 : 760, H = small ? 770 : 470;
  const cols = small ? 4 : 5;
  const LB = small ? [220, 70] : [70, 220], DB = small ? [220, 650] : [690, 220];
  const gx = small ? 96 : 84, gy = small ? 88 : 92;
  const g0 = small ? [76, 160] : [190, 84];
  const pos = k => [g0[0] + (k % cols) * gx, g0[1] + Math.floor(k / cols) * gy];
  const sendEnd = 6.2;
  const each = (sendEnd - 0.8) / v.n;
  let s = '';
  s += balancer(...LB, 'Load balancer');
  s += database(...DB, 'Database', '', now >= sendEnd);
  const arrived = new Array(20).fill(0);
  v.order.forEach((k, i) => {
    const start = 0.8 + i * each, end = start + 0.9;
    s += travelDisc(now, start, end, small ? [LB[0], LB[1] + 66] : [LB[0] + 30, LB[1]], pos(k), '--miss', { r: 6 });
    if (now >= end) arrived[k]++;
  });
  for (let k = 0; k < 20; k++) {
    const [x, y] = pos(k);
    if (arrived[k] > 0 && now >= sendEnd) s = path(`M${x} ${y}L${DB[0]} ${DB[1]}`, { colour: '--db', width: 1, opacity: 0.35, dash: '2 5' }) + s;
  }
  for (let k = 0; k < 20; k++) {
    const [x, y] = pos(k);
    s += `<g transform="translate(${x} ${y}) scale(0.62) translate(${-x} ${-y})">${server(x, y, '')}</g>`;
    if (arrived[k]) s += chip(x + 22, y - 20, `${arrived[k]}`, '--miss', { size: 14 });
  }
  const reads = arrived.filter(Boolean).length;
  if (now >= sendEnd) s += chip(DB[0], DB[1] + (small ? -70 : -72), `${reads} read${reads === 1 ? '' : 's'}`, '--db', { size: 17 });
  s += text(small ? 24 : 30, small ? 32 : 30, `misses sent: ${arrived.reduce((a, b) => a + b, 0)}`, { size: 17, colour: '--muted', anchor: 'start' });
  const lines = {
    mug: ['5 misses on 5 servers: still 5 database reads', '5 misses, 5 servers, 5 reads'],
    sale: ['51 misses on 18 servers: 18 database reads', '51 misses, 18 servers, 18 reads'],
  };
  s += outcome(now, 8.6, W, H, lines[variant] ?? lines.mug, small);
  return svg(s, small, W, H);
}
const serverAlts = {
  mug: 'A load balancer sends the mug’s five misses to twenty servers at random. Each lands on a different server, so each server sees one miss and reads the database: five reads.',
  sale: 'During the sale, 51 misses are sent at random to twenty servers. They land on eighteen of them, between one and five apiece. Each server shares its misses down to one read, so the database receives eighteen reads.',
};
export const servers = makeScene({
  title: 'Where the misses land',
  duration: SV * 1000,
  defaultVariant: 'mug',
  actions: [{ value: 'mug', label: 'The mug' }, { value: 'sale', label: 'A sale' }],
  draw: drawServers,
  alt: serverAlts.mug,
  altFor: v => serverAlts[v] ?? serverAlts.mug,
  textAlternative: `${serverAlts.mug} ${serverAlts.sale} Sharing within each server leaves one database read for every server that received a miss.`,
  caption: 'Each server shares its own misses down to one read. With twenty servers and a handful of misses, most servers see only one, so sharing within a server saves little until the crowd grows.',
});


// Data-register figures for Operating a cache: counter samples across a restart
// (counters), where a slow lookup waited (waits), what moved when builds rose (causes),
// recovery from each kind of failure (deploy), load on each primary (hotkey), rollout
// builds (rollout), the cache-disabled test (disabled) and a cold refill (refill).
// Values come from data.mjs, generated from model.mjs, or are the article's own.
import { axis, bar, chip, chipWidth, disc, ease, makeScene, path, phase, pulse, svg, text } from '../bounce/ink.mjs';
import { data } from './data.mjs';

const GOOD = '--cache', BAD = '--miss', DB = '--db';
const fmt = n => Math.round(n).toLocaleString('en-GB');
const outcomeLine = (now, at, W, H, lines, small) => (now >= at ? text(W / 2, H - (small ? 22 : 16), lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 }) : '');
const poly = (pts, colour, width = 2.2, dash = '') => (pts.length > 1 ? path('M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L'), { colour, width, dash }) : '');

// ---- Counter samples across a restart -----------------------------------------------
const samples = [
  ['10:14:00', 'a3f0…', 812400000],
  ['10:15:00', 'a3f0…', 812533800],
  ['10:16:00', 'a3f0…', 812667300],
  ['10:17:00', 'a3f0…', 812801100],
  ['10:18:00', '0988…', 36600],
  ['10:19:00', '0988…', 160800],
  ['10:20:00', '0988…', 291600],
];
const CD = 10;
function drawCounters(t, variant, small) {
  const now = t * CD;
  const naive = variant !== 'checked';
  const W = small ? 440 : 760;
  const top = small ? 40 : 46, rowH = small ? 70 : 42;
  const H = top + 40 + samples.length * rowH + (small ? 70 : 56);
  let s = '';
  const head = (x, label, anchor = 'start') => text(x, top, label, { size: 15, colour: '--muted', anchor });
  if (small) s += head(24, 'sample') + head(150, 'run_id') + head(416, 'keyspace_hits', 'end');
  else s += head(40, 'sample') + head(160, 'run_id') + head(420, 'keyspace_hits', 'end') + head(460, 'hits a second, from the difference');
  const rateX0 = small ? 24 : 460, rateX1 = small ? 330 : 680;
  const scale = r => (rateX1 - rateX0) * r / 2500;
  samples.forEach(([time, run, hits], i) => {
    const at = 0.6 + i * 1.0;
    if (now < at) return;
    const y = top + 40 + i * rowH;
    const restarted = i && run !== samples[i - 1][1];
    s += text(small ? 24 : 40, y, time, { size: 16, anchor: 'start' });
    s += chip(small ? 150 : 160, y - 6, run, restarted ? '--c2' : '--line', { size: 14, anchor: 'start' });
    s += text(small ? 416 : 420, y, fmt(hits), { size: 16, anchor: 'end' });
    if (!i) { s += text(rateX0, small ? y + 30 : y, '—', { size: 15, colour: '--muted', anchor: 'start' }); return; }
    const rate = (hits - samples[i - 1][2]) / 60;
    const ry = small ? y + 28 : y - 6;
    const grow = ease(phase(now, at + 0.2, at + 0.8));
    if (rate >= 0) {
      s += bar(rateX0, rateX0 + scale(rate) * grow, ry, GOOD, 12);
      if (grow > 0.9) s += text(rateX0 + scale(rate) + 10, ry + 5, fmt(rate), { size: 15, anchor: 'start' });
    } else if (naive) {
      s += chip(rateX0, ry, `${(rate / 1e6).toFixed(1)} million`, BAD, { size: 15, anchor: 'start' }) + pulse(now, at + 0.2, rateX0 + 30, ry, BAD, 10);
    } else {
      s += chip(rateX0, ry, 'skipped: run_id changed', '--c2', { size: 15, anchor: 'start', dash: '4 4' }) + pulse(now, at + 0.2, rateX0 + 30, ry, '--c2', 10);
    }
  });
  const outcomes = {
    naive: ['Subtracting across the restart reports minus 13.5 million hits a second', 'The restart reads as −13.5 million a second'],
    checked: ['Checking run_id first skips the one interval that spans the restart', 'Checking run_id skips the restart'],
  };
  return svg(s + outcomeLine(now, 0.6 + samples.length + 0.6, W, H, outcomes[naive ? 'naive' : 'checked'], small), small, W, H);
}
const counterAlts = {
  naive: 'Seven samples of Redis’s keyspace_hits counter, one a minute from 10:14 to 10:20. Up to 10:17 the run_id is a3f0 and the total climbs by about 133,000 a minute, about 2,230 hits a second. At 10:18 the run_id is 0988 and the total is only 36,600, because Redis restarted at 10:17:40. Subtracting the 10:17 sample from the 10:18 sample gives minus 13.5 million hits a second. After that the rates return to about 2,100 a second.',
  checked: 'The same seven samples, with the run_id compared before subtracting. The interval from 10:17 to 10:18 spans a change of run_id, so it is skipped rather than reported. The other intervals show about 2,230 hits a second before the restart and about 2,100 after.',
};
export const counters = makeScene({
  title: 'Counters across a restart', duration: CD * 1000, defaultVariant: 'naive',
  actions: [{ value: 'naive', label: 'Subtract every sample' }, { value: 'checked', label: 'Check run_id first' }],
  draw: drawCounters, alt: counterAlts.naive, altFor: v => counterAlts[v] ?? counterAlts.naive,
  textAlternative: `Subtract every sample: ${counterAlts.naive} Check run_id first: ${counterAlts.checked}`,
  caption: 'Redis’s running total of hits, sampled once a minute, with Redis restarting at 10:17:40. The rate is the difference between two samples, divided by 60 seconds.',
});

// ---- Where a slow lookup waited ------------------------------------------------------
const segments = {
  pool: ['waiting for a pooled connection', '--c1', false],
  connect: ['opening a connection: TCP, then TLS', '--c1', false],
  network: ['the network, there and back', '--muted', false],
  queue: ['waiting behind another command', '--c2', false],
  exec: ['Redis running the GET', '--cache', true],
  transfer: ['sending the reply', '--c3', false],
};
const incidents = {
  normal: { label: 'A normal lookup', parts: [['network', 0.3], ['exec', 0.002]] },
  pool: { label: 'Pool exhausted', parts: [['pool', 18], ['network', 0.3], ['exec', 0.002]] },
  connect: { label: 'A new connection each time', parts: [['connect', 0.6], ['network', 0.3], ['exec', 0.002]] },
  queue: { label: 'Behind a slow command', parts: [['network', 0.3], ['queue', 21], ['exec', 0.002]] },
  large: { label: 'A 20 MB value', parts: [['network', 0.3], ['exec', 10.4], ['transfer', 50]] },
};
const ms = v => (v < 0.01 ? `${Math.round(v * 1000)} µs` : v < 1 ? `${+v.toFixed(2)} ms` : `${Math.round(v * 10) / 10} ms`);
const WD = 8;
function drawWaits(t, variant, small) {
  const now = t * WD;
  const inc = incidents[variant] ?? incidents.queue;
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 60, X1 = small ? 416 : 720;
  const MAX = 62, x = v => X0 + (X1 - X0) * v / MAX;
  const barY = small ? 110 : 100;
  const total = inc.parts.reduce((a, [, v]) => a + v, 0);
  const grow = ease(phase(now, 0.6, 3.6)) * total;
  let s = text(X0, barY - 36, `The lookup took ${ms(total)}`, { size: 18, weight: 600, anchor: 'start' });
  s += path(`M${X0} ${barY}H${X1}`, { colour: '--line', width: 1, opacity: 0.4 });
  let at = 0;
  for (const [id, v] of inc.parts) {
    const from = at, to = at + v;
    if (grow > from) s += `<rect x="${x(from).toFixed(1)}" y="${barY - 12}" width="${Math.max(3, x(Math.min(to, grow)) - x(from)).toFixed(1)}" height="24" fill="var(${segments[id][1]})"/>`;
    at = to;
  }
  s += axis(X0, X1, barY + 26, [0, 20, 40, 60], x, v => `${v} ms`, { size: 15 });
  // The parts, as rows: what each step took, and whether the slow log sees it.
  const top = small ? 230 : 210, gap = small ? 62 : 40;
  s += text(X0, top - 34, 'Where the time went', { size: 16, weight: 600, anchor: 'start' });
  s += text(X1, top - 34, 'in the slow log?', { size: 16, weight: 600, anchor: 'end' });
  inc.parts.forEach(([id, v], i) => {
    const appear = 3.8 + i * 0.5;
    if (now < appear) return;
    const y = top + i * gap;
    const [name, colour, seen] = segments[id];
    s += `<rect x="${X0}" y="${y - 8}" width="16" height="16" fill="var(${colour})"/>`;
    s += text(X0 + 26, y + 6, name, { size: 16, anchor: 'start' });
    s += text(small ? X0 + 26 : 520, small ? y + 30 : y + 6, ms(v), { size: 16, weight: 600, anchor: 'start' });
    s += chip(X1, small ? y + 22 : y, seen ? (v >= 10 ? 'yes' : 'too short') : 'no', seen && v >= 10 ? DB : '--line', { size: 14, anchor: 'end' });
  });
  const H = top + inc.parts.length * gap + (small ? 90 : 70);
  const outcome = {
    normal: ['Nearly all of it is the network', 'Nearly all network'],
    pool: ['It waited 18 ms before Redis saw anything', '18 ms before Redis saw it'],
    connect: ['Two extra round trips before every GET', 'Two extra round trips'],
    queue: ['It waited 21 ms inside Redis, and the slow log has none of it', '21 ms inside Redis, not logged'],
    large: ['The slow log records about 10 ms of the 60', 'The slow log records 10 ms of 60'],
  }[variant] ?? [];
  return svg(s + outcomeLine(now, 3.8 + inc.parts.length * 0.5 + 0.3, W, H, outcome, small), small, W, H);
}
const waitAlts = {
  normal: 'A normal lookup takes about 0.3 ms: nearly all of it the network there and back, with about 2 microseconds of Redis running the GET, too short for the slow log.',
  pool: 'A lookup that takes about 18.3 ms because it waited 18 ms for a connection from an exhausted pool before the command was sent. Redis ran it in 2 microseconds, and the slow log sees nothing.',
  connect: 'A lookup that opens a new connection each time, over a network with a 0.3 ms round trip. Setting up TCP takes one round trip and TLS at least one more, about 0.6 ms, before the GET makes its own 0.3 ms round trip and runs in 2 microseconds. The lookup takes about three times as long as a normal one, the slow log sees nothing, and Redis sees only its count of connections received climbing.',
  queue: 'A lookup that waited 21 ms in Redis’s queue behind another command, plus 0.3 ms of network and 2 microseconds of execution. The wait is inside Redis, but the slow log records only execution, so it does not appear.',
  large: 'A lookup of a 20 MB value: 0.3 ms of network, 10.4 ms of execution, just over the slow log’s 10 ms threshold, so it is recorded, and 50 ms of sending the reply, which is not.',
};
export const waits = makeScene({
  title: 'Where a slow lookup waited', duration: WD * 1000, defaultVariant: 'queue',
  actions: Object.entries(incidents).map(([value, { label }]) => ({ value, label })),
  draw: drawWaits, alt: waitAlts.queue, altFor: v => waitAlts[v] ?? waitAlts.queue,
  textAlternative: Object.entries(incidents).map(([k, { label }]) => `${label}: ${waitAlts[k]}`).join(' '),
  caption: 'One lookup of a card, split into the steps it waited for, in five situations, over a network with a 0.3 ms round trip. Only Redis running the command can reach the slow log, and only when it takes over 10 ms.',
});

// ---- What moved when builds rose ----------------------------------------------------
// The restart is drawn from the cold-refill simulation: its first ten seconds.
const restartCause = { ...data.causes[0], id: 'restart', label: 'A restart', hit: data.restart.hit, builds: data.restart.builds, expired: 'none yet', keys: 'refilling from 0', run: 'new' };
const causeList = [...data.causes.map(c => ({ ...c, run: 'same', memory: c.id === 'eviction' ? 'at its limit' : 'under limit' })), { ...restartCause, memory: 'under limit' }];
const causeById = Object.fromEntries(causeList.map(c => [c.id, c]));
const gauges = [
  ['Card requests a second', c => c.requests, v => fmt(Math.round(v / 50) * 50)],
  ['Usable-hit ratio', c => c.hit, v => `${Math.round(v)}%`],
  ['Card builds a second', c => c.builds, v => fmt(Math.round(v / 10) * 10)],
  ['Evictions', c => c.evicted, v => v],
  ['Expirations a second', c => c.expired, v => (typeof v === 'number' ? (v < 50 ? 'almost none' : `about ${fmt(v)}`) : v)],
  ['Memory', c => c.memory, v => v],
  ['Cards in the cache', c => c.keys, v => (typeof v === 'number' ? `about ${fmt(v)}` : v)],
  ['run_id', c => c.run, v => v],
];
const KD = 9;
function drawCauses(t, variant, small) {
  const now = t * KD;
  const base = causeById.normal, c = causeById[variant] ?? causeById.lifetime;
  const W = small ? 440 : 760;
  const top = small ? 60 : 60, gap = small ? 78 : 50;
  let s = '';
  const nowLabel = variant === 'restart' ? 'first 10 s' : 'now';
  if (!small) s += text(330, top - 22, 'normal', { size: 15, colour: '--muted', anchor: 'start' }) + text(495, top - 22, nowLabel, { size: 15, colour: '--muted', anchor: 'start' });
  else s += text(24, top - 30, `normal → ${nowLabel}`, { size: 15, colour: '--muted', anchor: 'start' });
  gauges.forEach(([label, get, show], i) => {
    const at = 0.6 + i * 0.45;
    const y = top + 20 + i * gap;
    const b = get(base), v = get(c);
    const moved = b !== v;
    const p = ease(phase(now, at, at + 0.9));
    const cur = typeof v === 'number' && typeof b === 'number' ? b + (v - b) * p : (p >= 0.5 ? v : b);
    const colour = moved ? (i === 2 && v > data.limit ? BAD : '--c2') : '--line';
    if (small) {
      s += text(24, y - 22, label, { size: 16, anchor: 'start' });
      s += chip(24, y + 8, show(b), '--line', { size: 15, anchor: 'start' });
      s += text(159, y + 14, '→', { size: 17, colour: '--muted' });
      if (now >= at) s += chip(178, y + 8, show(cur), colour, { size: 15, anchor: 'start' }) + (moved ? pulse(now, at + 0.9, 220, y + 8, colour, 10) : '');
    } else {
      s += text(40, y + 6, label, { size: 17, anchor: 'start' });
      s += chip(330, y, show(b), '--line', { size: 15, anchor: 'start' });
      s += text(472, y + 6, '→', { size: 17, colour: '--muted' });
      if (now >= at) s += chip(495, y, show(cur), colour, { size: 15, anchor: 'start' }) + (moved ? pulse(now, at + 0.9, 535, y, colour, 10) : '');
    }
    if (i === 2 && now >= at) {
      // Builds against the database's limit.
      const X0 = small ? 290 : 600, X1 = small ? 416 : 730, MAX = 1100;
      const xb = val => X0 + (X1 - X0) * val / MAX;
      const by = small ? y + 8 : y;
      s += bar(X0, xb(cur), by, cur > data.limit ? BAD : DB, 12);
      s += path(`M${xb(data.limit)} ${by - 14}V${by + 14}`, { colour: '--ink', width: 1.4, dash: '3 3' });
      s += text(xb(data.limit), by - 20, 'limit 1,000', { size: small ? 15 : 13, colour: '--muted', anchor: 'end' });
    }
  });
  const H = top + 20 + gauges.length * gap + (small ? 60 : 44);
  const outcome = {
    lifetime: ['Same requests, fewer cards in the cache, nothing evicted', 'Fewer cards, nothing evicted'],
    eviction: ['Evictions rising and memory at its limit', 'Evictions, memory full'],
    key: ['Same requests, about three times as many cards', 'Three times as many cards'],
    traffic: ['Twice the requests, and a higher hit ratio', 'Twice the requests'],
    restart: ['A new run_id, and a cache filling from empty', 'A new run_id'],
  }[variant] ?? [];
  return svg(s + outcomeLine(now, 0.6 + gauges.length * 0.45 + 1, W, H, outcome, small), small, W, H);
}
const causeText = c => `${c.label}${c.id === 'restart' ? ', over its first ten seconds' : ''}: card requests about ${fmt(Math.round(c.requests / 50) * 50)} a second, usable-hit ratio ${c.hit}%, card builds about ${fmt(Math.round(c.builds / 10) * 10)} a second against the fill limit of 1,000, evictions ${c.evicted}, expirations ${typeof c.expired === 'number' ? (c.expired < 50 ? 'almost none' : `about ${fmt(c.expired)} a second`) : 'none yet'}, memory ${c.memory}, ${typeof c.keys === 'number' ? `about ${fmt(c.keys)} cards` : 'cards'} in the cache${typeof c.keys === 'number' ? '' : ' refilling from none'}, card lifetime ${c.ttl} seconds, run_id ${c.run === 'new' ? 'new' : 'unchanged'}.`;
const causeAlts = Object.fromEntries(causeList.filter(c => c.id !== 'normal').map(c => [c.id, `Normal peak: ${causeText(causeById.normal).replace(/^[^:]+: /, '')} ${causeText(c)}`]));
export const causes = makeScene({
  title: 'What moved when builds rose', duration: KD * 1000, defaultVariant: 'lifetime',
  actions: causeList.filter(c => c.id !== 'normal').map(c => ({ value: c.id, label: c.label })),
  draw: drawCauses, alt: causeAlts.lifetime, altFor: v => causeAlts[v] ?? causeAlts.lifetime,
  textAlternative: Object.values(causeAlts).join(' '),
  caption: 'Glaze’s gauges at a normal peak and after each of five changes that raise card builds.',
});

// ---- Recovering from each kind of failure -------------------------------------------
// Seconds after the failure at 5 s: unreachable until `down`, refilling until `warm`.
const recoveries = [
  { name: 'One instance', detail: 'the process crashes', down: 8, warm: 9, refused: 'about 4,400' },  // 3 s down × 1,450, plus about 280 reduced cards while refilling
  { name: 'One instance', detail: 'the machine is lost', down: 60, warm: 60, gap: true, refused: '87,000 a minute' },
  { name: 'Primary and replica', detail: 'failure noticed in 30 s', down: 37.4, warm: 37.4, refused: 'about 47,000' },
  { name: 'Primary and replica', detail: 'failure noticed in 5 s', down: 13.4, warm: 13.4, refused: 'about 12,000' },
];
const DD = 10;
function drawDeploy(t, _v, small) {
  const now = t * DD;
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 250, X1 = small ? 330 : 600;
  const x = sec => X0 + (X1 - X0) * sec / 60;
  const sweep = 60 * phase(now, 0.6, 7.6);
  const top = small ? 70 : 60, gap = small ? 120 : 78;
  let s = '';
  if (!small) s += text(620, top - 20, 'requests refused', { size: 15, colour: '--muted', anchor: 'start' });
  recoveries.forEach((r, i) => {
    const y = top + 30 + i * gap;
    if (small) {
      s += text(24, y - 34, `${r.name}: ${r.detail}`, { size: 16, anchor: 'start' });
    } else {
      s += text(X0 - 18, y - 4, r.name, { size: 17, anchor: 'end' }) + text(X0 - 18, y + 18, r.detail, { size: 15, colour: '--muted', anchor: 'end' });
    }
    const seg = (a, b, colour, dash = '') => {
      if (sweep <= a) return '';
      const end = Math.min(b, sweep);
      return dash ? path(`M${x(a)} ${y}H${x(end)}`, { colour, width: 10, dash }) : bar(x(a), x(end), y, colour, 14);
    };
    s += seg(0, 5, GOOD);
    if (r.gap) {
      s += seg(5, 24, BAD) + seg(28, r.down, BAD);
      if (sweep > 24) s += text((x(24) + x(28)) / 2, y + 6, '//', { size: 17, colour: '--muted' }) + text((x(24) + x(28)) / 2, y + 30, 'minutes', { size: 14, colour: '--muted' });
      if (sweep >= 60 && !small) s += text(x(60) - 4, y + 30, 'still down →', { size: 14, colour: '--muted', anchor: 'end' });
    } else s += seg(5, r.down, BAD);
    if (r.warm > r.down) s += seg(r.down, r.warm, '--c2');
    s += seg(r.warm, 60, GOOD);
    if (sweep >= 5) s += path(`M${x(5)} ${y - 16}V${y + 16}`, { colour: '--ink', width: 1.4 });
    if (sweep >= r.warm && !r.gap) s += pulse(0.6 + 7 * r.warm / 60, 0.6 + 7 * r.warm / 60, x(r.warm), y, GOOD, 8);
    if (sweep >= 60) s += chip(small ? 416 : 620, small ? y + 34 : y, r.refused, BAD, { size: 14, anchor: small ? 'end' : 'start' });
  });
  const axisY = top + 30 + (recoveries.length - 1) * gap + (small ? 72 : 40);
  s += axis(X0, X1, axisY, [0, 15, 30, 45, 60], x, v => `${v} s`, { size: 14 });
  const ly = axisY + (small ? 70 : 62);
  const legend = [[GOOD, 'full cards'], [BAD, 'cache unreachable: 3 in 5 refused'], ['--c2', 'refilling']];
  legend.forEach(([colour, label], i) => {
    const lx = small ? 24 : [60, 200, 540][i], yy = small ? ly + i * 30 : ly;
    s += bar(lx, lx + 22, yy, colour, 12) + text(lx + 30, yy + 5, label, { size: 15, anchor: 'start' });
  });
  const H = ly + (small ? 3 * 30 + 50 : 60);
  return svg(s + outcomeLine(now, 8, W, H, ['The longer Redis is unreachable, the more requests are refused', 'Longer outages refuse more'], small), small, W, H);
}
const deployText = 'Four timelines of the minute after a failure at 5 seconds. One instance whose process crashes is unreachable for about 3 seconds, refusing about 1,450 requests a second, about 4,400 in all, then refills, giving about 280 more requests a reduced card, nearly all in its first second. One instance whose machine is lost is still unreachable at the end of the minute, and stays so for minutes, refusing about 87,000 a minute. A primary and replica with Sentinel’s default 30-second detection is unreachable for about 32 seconds, then warm at once, refusing about 47,000. With 5-second detection it is unreachable for about 8 seconds, refusing about 12,000. While the cache is unreachable, the fill limit holds the database to 1,000 builds a second and about three requests in five, 1,450 a second, are refused.';
export const deploy = makeScene({
  title: 'Recovering from each failure', duration: DD * 1000, defaultVariant: 'story', draw: drawDeploy,
  alt: deployText, textAlternative: deployText,
  caption: 'What Glaze’s customers get in the minute after each kind of failure, with the fill limit holding the database to 1,000 builds a second.',
});

// ---- Load on each primary during a sale ---------------------------------------------
const HD = 8;
function drawHot(t, variant, small) {
  const now = t * HD;
  const v = data.hot[variant] ?? data.hot.three;
  const mugLoad = variant === 'local' ? 4 : 25000;
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 160, X1 = small ? 330 : 640, MAX = 26000;
  const x = val => X0 + (X1 - X0) * val / MAX;
  const top = small ? 60 : 50, gap = small ? 72 : 50;
  const grow = ease(phase(now, 0.6, 3.6));
  let s = '';
  v.load.forEach((load, i) => {
    const y = top + 20 + i * gap;
    const isMug = i === v.mug;
    const rest = isMug ? load - mugLoad : load;
    if (small) s += text(24, y - 20, `Primary ${i + 1}`, { size: 16, anchor: 'start' });
    else s += text(X0 - 18, y + 6, `Primary ${i + 1}`, { size: 17, anchor: 'end' });
    s += path(`M${X0} ${y}H${X1}`, { colour: '--line', width: 1, opacity: 0.3 });
    s += bar(X0, x(rest * grow) + 2, y, '--c1', 16);
    if (isMug && variant !== 'local') {
      const mg = ease(phase(now, 3.2, 5.2));
      s += bar(x(rest), x(rest + mugLoad * mg), y, '--c3', 16);
      if (mg > 0.3) s += chip(Math.max(X0 + 80, Math.min(x(rest + mugLoad * mg) - 6, X1 - 6)), small ? y + 23 : y - 26, 'the mug', '--c3', { size: 14, anchor: 'end' });
    }
    if (isMug && variant === 'local') {
      // The mug's lookups are too few to see as a bar, so they are printed.
      const mg = ease(phase(now, 3.2, 5.2));
      if (mg > 0.3) s += chip(X1 - 6, small ? y + 23 : y - 26, 'the mug: 25,000 → about 4', '--c3', { size: 14, anchor: 'end' });
    }
    if (now >= 5.4) s += text(small ? 416 : x(load) + 12, y + 6, fmt(load > 10000 ? Math.round(load / 100) * 100 : load), { size: 15, weight: 600, anchor: small ? 'end' : 'start' });
  });
  const axisY = top + 20 + (v.load.length - 1) * gap + 36;
  s += axis(X0, X1, axisY, [0, 10000, 20000], x, val => fmt(val), { size: 14 });
  s += text(X1, axisY + 54, 'lookups a second', { size: 14, colour: '--muted', anchor: 'end' });
  const H = axisY + (small ? 120 : 100);
  const outcome = {
    three: ['The mug’s primary gets about 25,600 lookups a second', 'Mug’s primary: about 25,600'],
    six: ['The mug’s primary still gets about 25,300 lookups a second', 'Mug’s primary: about 25,300'],
    local: ['Redis sees the mug about four times a second', 'The mug: about 4 a second'],
  }[variant] ?? [];
  return svg(s + outcomeLine(now, 5.8, W, H, outcome, small), small, W, H);
}
const hotAlts = {
  three: `During a sale, the mug’s card is asked for 25,000 times a second. With three primaries, primary 2 holds the mug’s slot and receives ${fmt(data.hot.three.load[1])} lookups a second; the others receive ${fmt(data.hot.three.load[0])} and ${fmt(data.hot.three.load[2])}. One Redis served over 100,000 card-sized lookups a second on the test machine, so the mug’s primary is busy but not saturated.`,
  six: `With six primaries, the other keys spread more thinly, between ${fmt(Math.min(...data.hot.six.load))} and ${fmt(Math.max(...data.hot.six.load.filter((_, i) => i !== data.hot.six.mug)))} lookups a second each, but primary 3 holds the mug’s slot and still receives ${fmt(data.hot.six.load[2])}.`,
  local: `Each of the twenty servers keeps the mug’s card in its own memory for five seconds, so the shared cache sees the mug at most once per server every five seconds: about four lookups a second instead of 25,000. Every other card is looked up as before, so the mug’s primary falls to ${fmt(data.hot.local.load[1])} a second, and the other two stay at ${fmt(data.hot.local.load[0])} and ${fmt(data.hot.local.load[2])}.`,
};
export const hotkey = makeScene({
  title: 'Load on each primary during a sale', duration: HD * 1000, defaultVariant: 'three',
  actions: [{ value: 'three', label: 'Three primaries' }, { value: 'six', label: 'Six primaries' }, { value: 'local', label: 'Local copies' }],
  draw: drawHot, alt: hotAlts.three, altFor: v => hotAlts[v] ?? hotAlts.three,
  textAlternative: `Three primaries: ${hotAlts.three} Six primaries: ${hotAlts.six} Local copies: ${hotAlts.local}`,
  caption: 'Card lookups reaching each Redis primary while the mug’s traffic is a hundred times normal, with keys placed by Redis Cluster’s hash slots.',
});

// ---- Line charts over time ----------------------------------------------------------
function frame(small, { top = 40, height }) {
  const W = small ? 440 : 760;
  const X0 = small ? 62 : 90, X1 = small ? 410 : 720;
  return { W, X0, X1, y0: top, y1: top + height };
}
// Axis labels are a little larger on a phone, where the drawing is scaled down.
const tick = small => (small ? 15 : 13);
function yAxis(X0, X1, y, ticks, label, small = false) {
  let s = '';
  for (const v of ticks) {
    s += path(`M${X0} ${y(v)}H${X1}`, { colour: '--line', width: 1, opacity: v ? 0.35 : 0.8 });
    s += text(X0 - 8, y(v) + 5, label(v), { size: tick(small), colour: '--muted', anchor: 'end' });
  }
  return s;
}

// Rollout: card builds a second, 0 to 200 s, for a good release and a faulty one.
const RD = 10;
const rolloutMarks = {
  once: [[20, 'all 20']],
  steps: [[20, '1 server'], [60, '5'], [100, '10'], [140, 'all 20']],
  faultyOnce: [[20, 'all 20'], [80, 'rolled back']],
  faultySteps: [[20, '1 server'], [80, 'rolled back']],
};
function drawRollout(t, variant, small) {
  const now = t * RD;
  const v = data.rollout[variant] ? variant : 'faultyOnce';
  const series = data.rollout[v];
  const { W, X0, X1, y0, y1 } = frame(small, { top: 40, height: small ? 300 : 260 });
  const SEC = data.rolloutSeconds, YMAX = 1300;
  const x = sec => X0 + (X1 - X0) * sec / SEC, y = val => y1 - (y1 - y0) * Math.min(val, YMAX) / YMAX;
  const sweep = SEC * phase(now, 0.6, 8.0);
  const clock = sec => 0.6 + 7.4 * sec / SEC;
  let s = yAxis(X0, X1, y, [0, 500, 1000], fmt, small);
  s += path(`M${X0} ${y(data.capacity)}H${X1}`, { colour: '--muted', width: 1.2, dash: '2 4' });
  s += text(X1, y(data.capacity) - 8, small ? 'database 1,200' : 'the database at full stretch', { size: tick(small) + 1, colour: '--muted', anchor: 'end' });
  s += path(`M${X0} ${y(data.limit)}H${X1}`, { colour: '--ink', width: 1.4, dash: '5 4' });
  s += text(X1, y(data.limit) + 20, 'fill limit', { size: tick(small) + 1, colour: '--muted', anchor: 'end' });
  for (const [sec, label] of rolloutMarks[v]) {
    if (sweep < sec) continue;
    // Step guides stop below the labels drawn over the curve.
    s += path(`M${x(sec)} ${y(450)}V${y1}`, { colour: '--muted', width: 1, dash: '2 4' });
    s += chip(x(sec), y1 + 60, label, '--muted', { size: tick(small) + 1 });
  }
  const pts = [];
  for (let k = 0; k < series.length && k + 0.5 <= sweep; k++) pts.push([x(k + 0.5), y(series[k])]);
  s += poly(pts, DB, 2);
  const peak = Math.max(...series), at = series.indexOf(peak);
  const refused = data.rolloutRefused[v].reduce((a, b) => a + b, 0);
  // A minute at the limit is the same state as an unreachable cache, so it is labelled as
  // that is in the text: three requests in five refused.
  const shown = `${fmt(Math.round(refused / 10) * 10)} refused`;
  const label = refused > 5000 ? (small ? '3 in 5 refused' : 'a minute at the limit, 3 in 5 refused') : refused ? `${fmt(peak)} a second, ${shown}` : `peak ${fmt(peak)} a second, none refused`;
  // A long stretch at the limit is labelled after it ends, above the line; a peak beside it.
  const lx = refused > 5000 ? x(80) + 10 : Math.min(x(at) + 10, X1 - chipWidth(label, 14));
  const showAt = refused > 5000 ? 81 : at + 1;
  if (sweep > showAt) s += chip(lx, y(peak) + (refused && refused < 5000 ? 30 : -22), label, refused ? BAD : DB, { size: 14, anchor: 'start' }) + pulse(now, clock(showAt), refused > 5000 ? x(80) : x(at), y(peak), refused ? BAD : DB, 8);
  // The 30-second second wave after a cold start: the first rush of cards expiring together.
  const wave = { once: 50, faultyOnce: 110 }[v];
  if (wave && sweep > wave + 2) s += chip(x(wave + 2), y(Math.max(...series.slice(wave, wave + 5))) - 26, 'second wave', '--muted', { size: 14, anchor: 'start' }) + pulse(now, clock(wave + 2), x(wave + 1.5), y(series[wave + 1]), '--muted', 8);
  s += text(X0, y0 - 16, 'card builds a second', { size: 14, colour: '--muted', anchor: 'start' });
  s += axis(X0, X1, y1 + 2, [0, 50, 100, 150, 200], x, v2 => `${v2} s`, { size: tick(small) });
  const H = y1 + (small ? 150 : 130);
  const outcome = {
    once: ['About 280 refused, most in the first second', 'About 280 refused'],
    steps: ['Builds stay below about 380 a second, and nothing is refused', 'Nothing refused'],
    faultyOnce: ['A minute at the limit, and three customers in five refused', 'A minute at the limit'],
    faultySteps: ['Builds rise to about 330 a second, and nothing is refused', 'Nothing refused'],
  }[v];
  return svg(s + outcomeLine(now, 8.4, W, H, outcome, small), small, W, H);
}
const sumRefused = v => data.rolloutRefused[v].reduce((a, b) => a + b, 0);
const rolloutAlts = {
  once: `Card builds a second over 200 seconds while Glaze moves to a new card format that works. All twenty servers switch at 20 seconds and every v2 key starts empty, as after a restart. With at most 20 builds in flight, ${fmt(Math.max(...data.rollout.once))} builds start in that second and about ${fmt(Math.round(sumRefused('once') / 10) * 10)} requests are refused, most of them in the first second. Builds fall back within a few seconds; 30 seconds later the cards filled in the first rush expire together, and a smaller second wave of builds follows. Then builds settle near 210.`,
  steps: `The same good release in steps: one server at 20 seconds, five at 60, ten at 100 and all twenty at 140. Builds rise a little at each step and peak at ${fmt(Math.max(...data.rollout.steps))} a second, far below the fill limit of 1,000, and nothing is refused. While half the servers use each version, builds settle around 330 a second, because each version’s cards are reused by half the traffic, so in total this costs more builds than going all at once.`,
  faultyOnce: `A faulty release, whose new format its own readers cannot use, goes to all twenty servers at 20 seconds and is rolled back at 80 seconds. Every request needs a build, so builds sit at the fill limit for the whole minute and about three requests in five are refused, as when the cache is unreachable. The rollback is a cold start too, because the old cards expired while nobody read them, so builds stay high for a few seconds after 80 seconds, then fall away, and 30 seconds later rise in a second wave as the cards saved in that rush expire together.`,
  faultySteps: `The same faulty release on one server first, at 20 seconds, rolled back at 80 seconds when the canary’s charts show it. Only that server’s 5% of the traffic needs builds for every card, so builds rise to about 330 a second, peak at ${fmt(Math.max(...data.rollout.faultySteps))}, and nothing is refused.`,
};
export const rollout = makeScene({
  title: 'Builds during a format change', duration: RD * 1000, defaultVariant: 'faultyOnce',
  actions: [{ value: 'faultyOnce', label: 'Faulty, all at once' }, { value: 'faultySteps', label: 'Faulty, one server first' }, { value: 'once', label: 'Good, all at once' }, { value: 'steps', label: 'Good, in steps' }],
  draw: drawRollout, alt: rolloutAlts.faultyOnce, altFor: v => rolloutAlts[v] ?? rolloutAlts.faultyOnce,
  textAlternative: `Faulty, all at once: ${rolloutAlts.faultyOnce} Faulty, one server first: ${rolloutAlts.faultySteps} Good, all at once: ${rolloutAlts.once} Good, in steps: ${rolloutAlts.steps}`,
  caption: 'Card builds a second as Glaze’s servers move to a new card format under a new key version, when the release works and when it is faulty.',
});

// Cache-disabled test: schematic lines over a ten-minute test, cache off from 2 to 6.
// `asked` is the card builds requests ask for; `built` the builds the database finishes
// in time to be used; `full` the share of customers given a full card.
const tests = {
  sized: {
    asked: m => (m < 2 ? 210 : m < 6 ? 2450 : m < 6.15 ? 1000 : 210),
    built: m => (m < 2 ? 210 : m < 6 ? 2450 : m < 6.15 ? 1000 : 210),
    full: () => 100,
  },
  limited: {
    asked: m => (m < 2 ? 210 : m < 6 ? 2450 : m < 6.05 ? 1000 : 210),
    built: m => (m < 2 ? 210 : m < 6 ? 1000 : m < 6.05 ? 1000 : 210),
    full: m => (m < 2 ? 100 : m < 6 ? 41 : m < 6.03 ? 80 : 100),
  },
  unlimited: {
    asked: m => (m < 2 ? 210 : 2450),
    built: m => (m < 2 ? 210 : m < 2.4 ? 210 + (1200 - 210) * (m - 2) / 0.4 : m < 2.6 ? 1200 : m < 3.6 ? 1200 - (1200 - 250) * (m - 2.6) : 250),
    full: m => (m < 2 ? 100 : m < 2.6 ? 100 - 65 * (m - 2) / 0.6 : m < 3.6 ? 35 - 29 * (m - 2.6) : m < 6 ? 6 : 8),
  },
};
const TD = 10;
function drawDisabled(t, variant, small) {
  const now = t * TD;
  const v = tests[variant] ? variant : 'limited';
  const W = small ? 440 : 760;
  const X0 = small ? 62 : 110, X1 = small ? 410 : 720;
  const x = m => X0 + (X1 - X0) * m / 10;
  const sweep = 10 * phase(now, 0.6, 8.0);
  const p1 = { y0: small ? 100 : 90, y1: small ? 280 : 240 };
  const p2 = { y0: p1.y1 + (small ? 90 : 80), y1: p1.y1 + (small ? 240 : 210) };
  const YMAX = 2900;
  const yb = val => p1.y1 - (p1.y1 - p1.y0) * val / YMAX;
  const yf = val => p2.y1 - (p2.y1 - p2.y0) * val / 100;
  const ts = tick(small);
  let s = '';
  // The test window.
  s += `<rect x="${x(2)}" y="${p1.y0 - 10}" width="${x(6) - x(2)}" height="${p2.y1 - p1.y0 + 10}" fill="var(--muted)" opacity="0.14"/>`;
  s += text((x(2) + x(6)) / 2, p1.y0 - 18, 'cache switched off', { size: 14, colour: '--muted' });
  s += yAxis(X0, X1, yb, [0, 1000, 2450], fmt, small) + yAxis(X0, X1, yf, [0, 50, 100], val => `${val}%`, small);
  // The database each result is about: one sized for no cache, or Glaze's.
  if (v === 'sized') {
    s += path(`M${X0} ${yb(2750)}H${X1}`, { colour: '--muted', width: 1, dash: '2 4' });
    s += text(X1, yb(2750) - 8, small ? 'this database: over 2,450' : 'this database at full stretch: over 2,450', { size: ts, colour: '--muted', anchor: 'end' });
  } else {
    s += path(`M${X0} ${yb(1000)}H${X1}`, { colour: '--ink', width: 1.2, dash: '5 4' });
    s += path(`M${X0} ${yb(1200)}H${X1}`, { colour: '--muted', width: 1, dash: '2 4' });
    s += text(X1, yb(1200) - 6, small ? 'database 1,200' : 'Glaze’s database at full stretch 1,200', { size: ts, colour: '--muted', anchor: 'end' });
    s += text(X1, yb(1000) + ts + 5, 'fill limit 1,000', { size: ts, colour: '--muted', anchor: 'end' });
  }
  // Titles and a key for the two builds lines.
  s += text(X0, p1.y0 - 62, 'card builds a second', { size: 14, colour: '--muted', anchor: 'start' });
  const kx = small ? 230 : 360, ky = p1.y0 - 62;
  s += path(`M${kx} ${ky - 5}h22`, { colour: DB, width: 2.2 }) + text(kx + 28, ky, 'built in time', { size: 14, colour: '--muted', anchor: 'start' });
  if (v !== 'sized') s += path(`M${kx + (small ? 0 : 140)} ${ky - 5 + (small ? 22 : 0)}h22`, { colour: '--muted', width: 2, dash: '5 4' }) + text(kx + (small ? 28 : 168), ky + (small ? 22 : 0), 'asked for', { size: 14, colour: '--muted', anchor: 'start' });
  s += text(X0, p2.y0 - 18, 'customers given a full card', { size: 14, colour: '--muted', anchor: 'start' });
  const ap = [], bp = [], fp = [];
  for (let m = 0; m <= sweep + 1e-9; m += 0.02) { ap.push([x(m), yb(tests[v].asked(m))]); bp.push([x(m), yb(tests[v].built(m))]); fp.push([x(m), yf(tests[v].full(m))]); }
  if (v !== 'sized') s += poly(ap, '--muted', 2, '5 4');
  s += poly(bp, DB, 2.2) + poly(fp, GOOD, 2.2);
  // What the gap between the lines means.
  if (v === 'limited' && sweep > 4) s += text(x(4), (yb(2450) + yb(1200)) / 2 + 5, small ? 'the rest refused' : 'the rest refused: a reduced card', { size: ts, colour: '--ink' });
  if (v === 'unlimited' && sweep > 4.2) s += text(x(4.8), (yb(2450) + yb(1200)) / 2 + 5, small ? 'fills time out' : 'fills time out unsaved', { size: ts, colour: '--ink' });
  s += axis(X0, X1, p2.y1 + 2, [0, 2, 4, 6, 8, 10], x, m => `${m} min`, { size: ts });
  const H = p2.y1 + (small ? 110 : 90);
  const outcome = {
    sized: ['All 2,450 cards a second built, and every one served', 'Every card served'],
    limited: ['1,000 builds a second, and three customers in five refused', '3 in 5 refused'],
    unlimited: ['Few builds finish in time, and the cache never refills', 'The cache never refills'],
  }[v];
  return svg(s + outcomeLine(now, 8.4, W, H, outcome, small), small, W, H);
}
const disabledAlts = {
  sized: 'A ten-minute test with the cache switched off from minute 2 to minute 6, against a database sized for no cache, which can build more than 2,450 cards a second. It builds every card asked for, 2,450 a second, and every customer gets a full card throughout. When the cache returns, builds briefly spike as it refills, then settle near 210.',
  limited: 'The same test with Glaze’s database, which cannot carry the peak alone and manages about 1,200 builds a second, and a working fill limit of 1,000. Requests ask for 2,450 builds a second; the limit lets 1,000 through, and the rest are refused and get the reduced card, so about two customers in five get a full card. When the cache returns, it refills within seconds and every customer gets a full card again.',
  unlimited: 'The same test with no working limit. Requests ask for 2,450 builds a second. The builds the database finishes in time rise to its 1,200, then collapse to about 250 as the overloaded database slows and fills time out before they can be saved; only a few per cent of customers get a full card. When the cache is switched back on, nothing is saved, so requests still ask for 2,450 builds and the service stays in that state. The shape is illustrative, not a measurement.',
};
export const disabled = makeScene({
  title: 'The cache-disabled test', duration: TD * 1000, defaultVariant: 'limited',
  actions: [{ value: 'sized', label: 'Sized for no cache' }, { value: 'limited', label: 'Sized for the cache, limited' }, { value: 'unlimited', label: 'No working limit' }],
  draw: drawDisabled, alt: disabledAlts.limited, altFor: v => disabledAlts[v] ?? disabledAlts.limited,
  textAlternative: `Sized for no cache: ${disabledAlts.sized} Sized for the cache, limited: ${disabledAlts.limited} No working limit: ${disabledAlts.unlimited}`,
  caption: 'The three results the cache-disabled test can give, in a test environment replaying Glaze’s peak hour, with the cache switched off for four minutes. The lines show the shape of each result, not a measurement.',
});

// Cold refill under the fill limit: usable hits and refused requests, 0 to 60 s.
const FD = 10;
function drawRefill(t, _v, small) {
  const now = t * FD;
  const W = small ? 440 : 760;
  const X0 = small ? 62 : 110, X1 = small ? 410 : 720;
  const x = sec => X0 + (X1 - X0) * sec / 60;
  const sweep = 60 * phase(now, 0.6, 8.0);
  const p1 = { y0: 60, y1: small ? 240 : 220 };
  const p2 = { y0: p1.y1 + (small ? 90 : 80), y1: p1.y1 + (small ? 240 : 210) };
  const yh = val => p1.y1 - (p1.y1 - p1.y0) * val / 100;
  const yr = val => p2.y1 - (p2.y1 - p2.y0) * val / 1100;
  let s = yAxis(X0, X1, yh, [0, 50, 90], val => `${val}%`, small) + yAxis(X0, X1, yr, [0, 500, 1000], fmt, small);
  s += text(X0, p1.y0 - 18, 'usable-hit ratio', { size: 14, colour: '--muted', anchor: 'start' });
  s += text(X0, p2.y0 - 18, `each second: builds, then refused requests (${fmt(data.refill.refused.reduce((a, b) => a + b, 0))} in all)`, { size: 14, colour: '--muted', anchor: 'start' });
  s += path(`M${X0} ${yr(data.limit)}H${X1}`, { colour: '--ink', width: 1.2, dash: '5 4' });
  const pts = [];
  const bw = (X1 - X0) / 60 * 0.7;
  data.refill.hit.forEach((h, k) => {
    if (k + 0.5 > sweep) return;
    pts.push([x(k + 0.5), yh(h)]);
    const b = data.refill.builds[k], r = data.refill.refused[k];
    s += `<rect x="${(x(k + 0.5) - bw / 2).toFixed(1)}" y="${yr(b).toFixed(1)}" width="${bw.toFixed(1)}" height="${(p2.y1 - yr(b)).toFixed(1)}" fill="var(${DB})"/>`;
    if (r) s += `<rect x="${(x(k + 0.5) - bw / 2).toFixed(1)}" y="${yr(Math.min(1100, b + r)).toFixed(1)}" width="${bw.toFixed(1)}" height="${(yr(b) - yr(Math.min(1100, b + r))).toFixed(1)}" fill="var(${BAD})"/>`;
  });
  s += poly(pts, GOOD, 2.2);
  if (sweep > 31) s += chip(x(30.5), yh(70), 'second wave', '--muted', { size: 14 }) + pulse(now, 0.6 + 7.4 * 31 / 60, x(30.5), yh(87), '--muted', 8);
  s += axis(X0, X1, p2.y1 + 2, [0, 10, 20, 30, 40, 50, 60], x, sec => `${sec} s`, { size: tick(small) });
  const H = p2.y1 + (small ? 110 : 90);
  return svg(s + outcomeLine(now, 8.4, W, H, ['Nearly all the refusals come in the first second', 'Refusals in the first second'], small), small, W, H);
}
const refillText = `Glaze’s shared cache restarts empty at peak, with the fill token sharing each card’s fill and at most 20 builds in flight, about 1,000 a second. In the first second, ${data.refill.hit[0]}% of lookups already hit, builds sit at the limit and ${data.refill.refused[0]} requests are refused and given a reduced card; after that, ${data.refill.refused.slice(1).reduce((a, b) => a + b, 0)} more in all. The usable-hit ratio passes 80% after three and a half seconds and 90% after about nine. At 30 seconds, the cards saved in the first rush expire together and the ratio dips to about ${data.refill.hit[30]}% before recovering.`;
export const refill = makeScene({
  title: 'A cold cache refilling under the limit', duration: FD * 1000, defaultVariant: 'story', draw: drawRefill,
  alt: refillText, textAlternative: refillText,
  caption: 'The minute after Glaze’s shared cache restarts empty at peak, with at most 20 builds in flight.',
});

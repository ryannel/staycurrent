// Figure 10. Database builds a second around a cold start, in each placement, from the
// seeded replays in replays.mjs. Small multiples share one scale.
import { ease, makeScene, path, phase, svg, text } from '../bounce/ink.mjs';
import { replays, WINDOW, AT, FIRST_QUARTER } from './replays.mjs';
import { DB_CAPACITY, CARD_HIT, SERVERS, CHANGES, hitRatio, totalRate } from './model.mjs';

const D = 10;
const events = {
  shared: { label: 'Shared cache restarts', mark: 'cache restarts' },
  server: { label: 'One server restarts', mark: 'server restarts' },
  deploy: { label: 'Deploy all 20 servers', mark: 'deploy begins' },
};
const panels = [['local', 'Local only'], ['shared', 'Shared only']];
// Each placement's usual load, from the model rather than one seeded replay, so the
// steady levels read the same on every tab and in the prose.
const usual = { local: totalRate * (1 - hitRatio(30, SERVERS, CHANGES)), shared: totalRate * (1 - CARD_HIT) };
const tens = v => (Math.round(v / 10) * 10).toLocaleString('en-GB');
const YMAX = 1500;
const about = v => `about ${(Math.round(v / 100) * 100).toLocaleString('en-GB')}`;
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;

function draw(t, variant, small) {
  const now = t * D;
  const ev = events[variant] ? variant : 'shared';
  const W = small ? 440 : 760;
  // The right margin holds each panel's 'limit' label.
  const X0 = small ? 62 : 90, X1 = small ? 398 : 680;
  const PH = small ? 118 : 104, gapY = small ? 54 : 40, top = 30;
  const x = s => X0 + (X1 - X0) * s / WINDOW;
  const sweep = Math.min(WINDOW, Math.max(0, (now - 0.4) / 6.4 * WINDOW));
  let s = '';
  panels.forEach(([key, label], i) => {
    const y0 = top + i * (PH + gapY) + 22, y1 = y0 + PH;
    const y = v => y1 - (y1 - y0) * Math.min(v, YMAX) / YMAX;
    const data = replays[ev][key];
    s += text(small ? 24 : 30, y0 - 10, label, { size: small ? 16 : 17, weight: 600, anchor: 'start' });
    for (const v of [0, 500, 1000]) {
      s += path(`M${X0} ${y(v)}H${X1}`, { colour: '--line', width: 1, opacity: v ? 0.4 : 0.8 });
      s += text(X0 - 8, y(v) + 5, v.toLocaleString('en-GB'), { size: 13, colour: '--muted', anchor: 'end' });
    }
    // What the database can do, from the shared example, labelled in every panel.
    s += path(`M${X0} ${y(DB_CAPACITY)}H${X1}`, { colour: '--db', width: 1.2, dash: '6 4', opacity: 0.9 });
    s += text(X1 + 6, y(DB_CAPACITY) + 5, 'limit', { size: 13, colour: '--muted', anchor: 'start' });
    // The event: a restart is not a miss, so its line is ink.
    s += path(`M${x(AT)} ${y0 - 2}V${y1}`, { colour: '--ink', width: 1.2, dash: '3 4', opacity: 0.7 });
    // The line, drawn up to the sweep.
    let d = '';
    for (let k = 0; k < data.length; k++) {
      const sx = k + 0.5;
      if (sx > sweep) break;
      d += `${k ? 'L' : 'M'}${x(sx).toFixed(1)} ${y(data[k]).toFixed(1)}`;
    }
    // Each panel is labelled, so every trace is drawn in ink.
    if (d) s += path(d, { colour: '--ink', width: 2 });
    // The outcome for this panel once drawn.
    if (sweep >= WINDOW) {
      const before = mean(data.slice(0, AT)), first = Math.max(...data.slice(AT, AT + 3)), peak = Math.max(...data.slice(AT));
      let line;
      if (first > before * 1.3) line = `${about(first)} in its first second`;
      else if (ev === 'deploy' && key === 'local') line = small ? `usually ${tens(usual[key])}, up to ${tens(peak)}` : `usually about ${tens(usual[key])}, up to ${tens(peak)} during the deploy`;
      else line = `about ${tens(usual[key])} a second, barely changed`;
      s += text(small ? 416 : X1, y0 - 10, line, { size: small ? 14 : 15, weight: 600, anchor: 'end' });
    }
    // A one-second count averages the burst away: when the shared cache restarts, its first
    // quarter-second runs above the limit, even with the model's instant fills.
    if (ev === 'shared' && key === 'shared' && sweep >= AT + 1) {
      const after = data[AT];
      const p = ease(phase(sweep, AT + 1, AT + 4));
      s += path(`M${x(AT + 0.5)} ${y(after)}L${x(AT + 0.125)} ${y(FIRST_QUARTER)}`, { colour: '--ink', width: 1, dash: '2 3', opacity: p }) + `<circle cx="${x(AT + 0.125).toFixed(1)}" cy="${y(FIRST_QUARTER).toFixed(1)}" r="3.5" fill="var(--ink)" opacity="${p.toFixed(2)}"/>`;
      s += text(x(AT) + 10, y(FIRST_QUARTER) + 5, small ? `first ¼ s: ${about(FIRST_QUARTER)} a second` : `its first quarter-second: ${about(FIRST_QUARTER)} a second`, { size: 13, colour: '--ink', weight: 600, anchor: 'start', opacity: p });
    }
  });
  // Shared time axis under the last panel.
  const ay = top + panels.length * (PH + gapY) - gapY + 22 + 6;
  for (const sec of [0, 10, 20, 30, 40]) {
    const sx = AT + sec;
    s += path(`M${x(sx)} ${ay}V${ay + 6}`, { colour: '--muted', width: 1.2 });
    s += text(x(sx), ay + 26, sec ? `+${sec} s` : events[ev].mark, { size: 14, colour: sec ? '--muted' : '--ink', weight: sec ? 400 : 600 });
  }
  s += text(small ? 24 : 30, ay + (small ? 60 : 58), small ? 'Database builds, counted per whole second' : 'Database builds each second, counted in whole seconds', { size: 15, colour: '--muted', anchor: 'start' });
  s += text(small ? 24 : 30, ay + (small ? 84 : 82), small ? `Dashed: its limit, about ${DB_CAPACITY.toLocaleString('en-GB')} a second` : `Dashed: what the database can run, about ${DB_CAPACITY.toLocaleString('en-GB')} a second`, { size: 15, colour: '--muted', anchor: 'start' });
  return svg(s, small, W, ay + (small ? 96 : 94));
}

const alts = {
  shared: 'When the shared cache restarts, local-only caches are unaffected at about 830 builds a second, more than two-thirds of the database’s limit of about 1,200. With a shared cache, builds jump from about 210 a second to about 1,000 in the first second, and its first quarter-second runs at about 1,400 a second, above the limit, even though the model fills each card instantly. Builds then fall away over half a minute, and rise again 30 seconds later when the first refills expire together.',
  server: 'When one server restarts, the shared cache is unaffected at about 210 builds a second. Local-only caches rise by a few dozen builds a second for a few seconds while that server refills.',
  deploy: 'During a deploy that restarts all 20 servers, two seconds apart, local-only caches carry extra load throughout, up to about 150 builds a second on top of their usual 830, which brings them within a few hundred of the database’s limit of about 1,200. The shared cache keeps the database at about 210 builds a second.',
};

export const coldstart = makeScene({
  title: 'Cold starts by placement',
  duration: D * 1000,
  defaultVariant: 'shared',
  actions: Object.entries(events).map(([value, e]) => ({ value, label: e.label })),
  draw,
  alt: 'Database builds a second before and after a cold start, in three placements.',
  altFor: v => alts[v] ?? alts.shared,
  textAlternative: `Each panel shows database builds a second from a replay of Glaze’s peak traffic, with the event at the dashed line. ${alts.shared} ${alts.server} ${alts.deploy}`,
  caption: 'Database builds each second around three kinds of restart, with a cache in each server and with one shared cache. The dot marks the shared cache’s first quarter-second after it restarts, which the one-second counts hide.',
});

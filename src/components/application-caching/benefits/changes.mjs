// Figure: a copy lives until it expires or until something on the card changes, whichever
// comes first. Three stretches of north's traffic: the mug for four seconds at peak on a
// card that shows the stock level (the design north rejects), the same four seconds on
// north's card, which shows only whether the mug is in stock, and the bowl for a minute and
// a half. Rates and per-minute counts come from model.mjs; the event times
// are one illustrative draw at those rates.
import { bar, disc, ease, makeScene, path, phase, pulse, svg, text } from '../bounce/ink.mjs';
import { CHANGES, changeRate, keyHitRatio, keyLife, rate } from './model.mjs';

const LEVEL = { stockLevel: true };

const D = 10, SWEEP = [0.6, 7.0];
const perMinute = (rank, changes) => {
  const r = rate(rank), h = keyHitRatio(r, keyLife(rank, 30, changes));
  return 60 * r * (1 - h);
};
const fmt = v => (v >= 50 ? (Math.round(v / 10) * 10).toLocaleString('en-GB') : v >= 5 ? Math.round(v).toLocaleString('en-GB') : (Math.round(v * 2) / 2).toLocaleString('en-GB'));
const SALES = [0.31, 0.62, 1.05, 1.27, 1.8, 2.21, 2.48, 2.95, 3.4, 3.71];
const BOWL = [3, 11, 24, 31, 44, 52, 57, 70, 83];

// Each variant lists its window, the requests (or a stream), the changes and the copies.
const variants = {
  level: {
    window: 4, ticks: [0, 1, 2, 3, 4], unit: 's',
    stream: '250 requests a second',
    changes: SALES.map(at => ({ at, label: 'sale', deletes: true })),
    copies: [0, ...SALES].map((from, i) => ({ from, to: [...SALES, 4][i], missAt: i ? from : null, endsBy: i < SALES.length ? 'change' : 'window' })),
    stat: `About ${fmt(perMinute(1, LEVEL))} misses a minute, nearly all after sales`,
    short: `About ${fmt(perMinute(1, LEVEL))} misses a minute`,
  },
  flag: {
    window: 4, ticks: [0, 1, 2, 3, 4], unit: 's',
    stream: '250 requests a second',
    changes: SALES.map(at => ({ at, label: 'sale', deletes: false })),
    copies: [{ from: 0, to: 4, missAt: null, endsBy: 'window' }],
    stat: `About ${fmt(perMinute(1, CHANGES))} misses a minute, nearly all at expiry`,
    short: `About ${fmt(perMinute(1, CHANGES))} misses a minute`,
  },
  bowl: {
    window: 90, ticks: [0, 30, 60, 90], unit: 's',
    requests: BOWL,
    changes: [],
    copies: [{ from: 3, to: 33, missAt: 3, endsBy: 'expiry' }, { from: 44, to: 74, missAt: 44, endsBy: 'expiry' }, { from: 83, to: 90, missAt: 83, endsBy: 'window' }],
    stat: `About ${fmt(perMinute(2500, CHANGES))} misses a minute, after expiry`,
    short: `About ${fmt(perMinute(2500, CHANGES))} misses a minute`,
  },
};
const bowlChangeMinutes = Math.round(1 / changeRate(2500, CHANGES) / 60);

function draw(t, variant, small) {
  const now = t * D;
  const v = variants[variant] ?? variants.level;
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 190, X1 = small ? 416 : 720;
  const x = s => X0 + (X1 - X0) * s / v.window;
  const head = v.window * ease(phase(now, ...SWEEP));
  const seen = at => at <= head;
  const rows = small ? { req: 64, copy: 150, change: 244, axis: 286 } : { req: 56, copy: 126, change: 192, axis: 232 };
  let s = '';
  // Row labels: on desktop to the left of each row, on a phone above it.
  const label = (y, value) => (small
    ? text(X0, y - 26, value, { size: 16, colour: '--muted', anchor: 'start' })
    : text(X0 - 20, y + 6, value, { size: 17, colour: '--muted', anchor: 'end' }));
  s += label(rows.req, 'Requests');
  s += label(rows.copy, small ? 'Copy' : 'Copy in the cache');
  s += label(rows.change, 'Changes');
  // Requests: the mug's stream is too dense to draw one by one, so it is drawn as ticks
  // with its rate printed; the bowl's few requests are discs. Requests are drawn in the
  // muted ink, as in Figure 9, so that only misses carry the miss colour.
  if (v.stream) {
    let d = '';
    for (let px = X0; px <= x(head); px += 5) d += `M${px.toFixed(1)} ${rows.req - 7}V${rows.req + 7}`;
    if (d) s += path(d, { colour: '--muted', width: 1.2 });
    if (head > 0) s += text(small ? X1 : X1, rows.req - 16, v.stream, { size: 16, colour: '--muted', anchor: 'end' });
  } else {
    for (const at of v.requests) if (seen(at)) {
      s += disc(x(at), rows.req, '--muted', 7);
      s += pulse(now, SWEEP[0] + (SWEEP[1] - SWEEP[0]) * at / v.window, x(at), rows.req, '--muted', 6, 0.5);
    }
  }
  // Copies: a teal bar while a copy is alive. A copy starts at a miss and ends at its
  // expiry or at the next change, whichever comes first.
  for (const c of v.copies) {
    if (!seen(c.from)) continue;
    const end = Math.min(c.to, head);
        const x1 = x(c.from) + (c.missAt !== null ? 5 : 0), x2 = x(end) - (end === c.to && c.endsBy === 'change' ? 5 : 0);
    s += bar(x1, Math.max(x1 + 1, x2), rows.copy, '--cache', 10);
    if (c.missAt !== null) {
      s += disc(x(c.missAt), rows.copy, '--miss', 6);
      s += pulse(now, SWEEP[0] + (SWEEP[1] - SWEEP[0]) * c.missAt / v.window, x(c.missAt), rows.copy, '--miss', 6, 0.5);
      // Name one miss on the mug (where the label has room) and every miss on the bowl.
      const named = v.stream ? c === v.copies[small ? 5 : 1] : true; // the sixth copy starts at 1.8 s, clear of the phone's row label
      const ly = v.stream ? rows.copy - 18 : small ? rows.copy + 28 : rows.copy - 18;
      if (named) s += text(x(c.missAt), ly, 'miss', { size: 15, colour: '--ink', weight: 600 });
    }
    if (c.endsBy === 'expiry' && seen(c.to)) s += text(x(c.to), small ? rows.copy - 16 : rows.copy + 28, 'expires', { size: 15, colour: '--muted' });
  }
  // Changes: a sale on the mug's card deletes the copy, and the next request misses.
  v.changes.forEach((c, i) => {
    if (!seen(c.at)) return;
    s += path(`M${x(c.at)} ${rows.change - 10}V${rows.copy + 9}`, { colour: c.deletes ? '--ink' : '--line', width: 1.2, dash: '2 3', opacity: c.deletes ? 1 : 0.6 });
    s += disc(x(c.at), rows.change, c.deletes ? '--c2' : '--line', 5);
    if (i === 0) s += text(x(c.at) + (small ? 10 : 12), rows.change + 24, c.deletes ? 'each sale deletes the copy' : 'sales leave “in stock” alone', { size: 15, colour: '--muted', anchor: 'start' });
  });
  if (!v.changes.length && head > 0) s += text(X0, rows.change + 6, `none: the bowl changes about once every ${bowlChangeMinutes} minutes`, { size: 15, colour: '--muted', anchor: 'start' });
  // Time axis.
  s += path(`M${X0} ${rows.axis}H${X1}`, { colour: '--muted', width: 1.2 });
  for (const tk of v.ticks) {
    s += path(`M${x(tk)} ${rows.axis}V${rows.axis + 6}`, { colour: '--muted', width: 1.2 });
    s += text(x(tk), rows.axis + 26, `${tk} s`, { size: 15, colour: '--muted', anchor: tk === 0 && small ? 'start' : tk === v.window && small ? 'end' : 'middle' });
  }
  // Outcome, once the stretch has played.
  const p = ease(phase(now, SWEEP[1] + 0.3, SWEEP[1] + 1.0));
  const oy = rows.axis + (small ? 70 : 72);
  if (p > 0) s += text(small ? 24 : 30, oy, small ? v.short : v.stat, { size: small ? 19 : 20, weight: 600, anchor: 'start', opacity: p });
  if (p > 0 && small) s += text(24, oy + 28, v.stat.replace(v.short, '').replace(/^, /, ''), { size: 16, colour: '--muted', anchor: 'start', opacity: p });
  return svg(s, small, W, oy + (small ? 44 : 18));
}

const mugMisses = fmt(perMinute(1, LEVEL)), flagMisses = fmt(perMinute(1, CHANGES)), bowlMisses = fmt(perMinute(2500, CHANGES));
const alts = {
  level: `Four seconds of the mug at peak, on a card that shows the stock level. Its 250 requests a second find a copy almost every time, but ten sales in those four seconds each delete the copy, and the request after each sale misses and builds the card again. Over a minute that is about ${mugMisses} misses, nearly all of them after sales; expiry alone would cause 2.`,
  flag: `The same four seconds on north’s card, which shows only whether the mug is in stock. The sales still happen, but they do not change “in stock”, so one copy serves every request. Over a minute the mug has about ${flagMisses} misses, nearly all when a copy expires; a review ends about one copy in seven early.`,
  bowl: `A minute and a half of the bowl, asked for about every ten seconds. Nine requests: a miss at 3 seconds, hits until the copy expires at 33, a miss at 44, hits until 74, and a miss at 83. Nothing changes the bowl in that time; it changes about once every ${bowlChangeMinutes} minutes. Its misses come from expiry, about ${bowlMisses} a minute.`,
};

export const changes = makeScene({
  title: 'How changes end copies early',
  duration: D * 1000,
  // Plays only once most of it is in view: it sits close below Figure 4, whose tabs the
  // reader may still be using.
  visibilityThreshold: 0.85,
  defaultVariant: 'level',
  actions: [{ value: 'level', label: 'Mug, stock level shown' }, { value: 'flag', label: 'Mug, “in stock” shown' }, { value: 'bowl', label: 'Bowl' }],
  draw,
  alt: 'Copies of a card over time, ended by expiry or by a change.',
  altFor: v => alts[v] ?? alts.level,
  textAlternative: `${alts.level} ${alts.flag} ${alts.bowl}`,
  caption: 'A copy lasts until it expires or until something on the card changes, whichever comes first. Show the stock level and sales end almost every copy of the busy mug; show only whether it is in stock and the copy runs unbroken, as the quiet bowl’s does until it expires.',
});

// Avoiding the crowd: serving the old card while one caller refreshes (serveold),
// probabilistic early refresh (early) and expiry jitter (jitter).
import { axis, chip, disc, makeScene, path, phase, pulse, svg, text } from '../bounce/ink.mjs';
import { laneScene } from './lanes.mjs';
import { expiryWaves } from './model.mjs';

const DB = '--db', TOKEN = '--c2', CARD = '--cache', BAD = '--miss';
const outcome = (now, at, W, H, lines, small) => now >= at ? text(W / 2, H - 18, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 }) : '';

// ---- Serving the old card while one caller refreshes ---------------------------------
const readers = (from, to, step = 1.5) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => ({ dot: 'readers', at: from + i * step, colour: CARD, r: 5 }));
export const serveold = laneScene({
  title: 'Serving the old card while one caller refreshes',
  lanes: [['card', 'Card in Redis'], ['readers', 'Readers'], ['db', 'Database']],
  span: 45, unit: 's', axis: [0, 10, 20, 30, 40],
  defaultVariant: 'wait',
  actions: [{ value: 'wait', label: 'Expire, then wait' }, { value: 'refresh', label: 'Refresh after 20 s' }],
  gap: { large: 84, small: 100 },
  variants: {
    wait: {
      items: [
        { bar: 'card', from: 0, to: 30, colour: CARD, label: '£20 card' },
        { vline: 30, label: 'hard limit: expires', anchor: 'end' },
        { bar: 'card', from: 30.6, to: 45, colour: CARD, label: 'new card' },
        ...readers(0.75, 29.25), ...readers(31.5, 44.5),
        { dot: 'readers', at: 30.3, colour: BAD, r: 8 }, { mark: 'readers', at: 29, phoneAt: 28, label: 'five wait for the build', colour: BAD, anchor: 'end' },
        { event: 'db', at: 30.3, label: 'build', colour: DB },
      ],
      outcome: ['At 30 s the card expires and five readers wait for the build', 'At 30 s, five readers wait'],
    },
    refresh: {
      items: [
        { bar: 'card', from: 0, to: 20.4, colour: CARD, label: '£20 card' },
        { vline: 20, label: 'soft limit', anchor: 'end' },
        { vline: 30, label: 'old card’s hard limit', anchor: 'start' },
        { bar: 'card', from: 20.4, to: 40.8, colour: CARD, label: 'new card' },
        { bar: 'card', from: 40.8, to: 45, colour: CARD },
        ...readers(0.75, 19.25), ...readers(21, 39), ...readers(42, 44.5),
        { dot: 'readers', at: 20.2, colour: TOKEN, r: 8 }, { mark: 'readers', at: 19, phoneAt: 18, label: 'one claims the refresh', colour: '--ink', anchor: 'end' },
        { dot: 'readers', at: 40.6, colour: TOKEN, r: 8 }, { mark: 'readers', at: 40.7, phoneAt: 44.8, label: 'again at 40 s', colour: '--ink', anchor: 'end' },
        { event: 'db', at: 20.3, label: 'build', colour: DB },
        { event: 'db', at: 40.7, label: 'build', colour: DB },
      ],
      outcome: ['A reader refreshes the card every 20 s and nobody waits', 'Refreshed every 20 s; nobody waits'],
    },
  },
  alts: {
    wait: 'The mug’s card is read about every second and a half in this drawing. At 30 seconds it expires; the readers in the next 20 ms, about five of them, miss and wait for one build, then the new card is saved.',
    refresh: 'The card has a soft limit at 20 seconds and a hard limit at 30. The first reader after 20 seconds claims the refresh, starts a build in the background and is given the old card at once. Everyone keeps getting the old card until the new one is saved moments later. At 40 seconds the new card reaches its own soft limit and the next reader refreshes it in the same way. Nobody waits, and no card reaches its hard limit.',
  },
  textAlternative: 'Expire, then wait: the card lives its full 30 seconds; when it expires, the readers who arrive during the 20 ms build miss and wait. Refresh after 20 s: the first reader after the 20-second soft limit claims the refresh and rebuilds the card in the background, still receiving the old card; every reader is answered at once, and the new card replaces the old one ten seconds before the hard limit. Twenty seconds later the new card is refreshed in the same way.',
  caption: 'The same card with and without a soft limit. With a refresh after 20 seconds, while the old card still has ten seconds of its budget left, nobody waits for the build.',
});

// ---- Probabilistic early refresh (XFetch) ------------------------------------------------
// Twelve requests, 4 ms apart, in the mug's last 48 ms. Each draws a head start of
// 20 ms × −ln(random); these draws are illustrative. A head start that reaches past the
// expiry refreshes; the second such reader finds the refresh already claimed.
const ROWS = [[-48, 6], [-44, 12], [-40, 3], [-36, 40], [-32, 9], [-28, 4], [-24, 14], [-20, 25], [-16, null], [-12, null], [-8, null], [-4, null]];
const WIN = -36, DUP = -20, SAVED = -16, ED = 10;
function drawEarly(t, variant, small) {
  const now = t * ED;
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 120, X1 = small ? 416 : 720;
  const lo = -52, hi = 14;
  const x = ms => X0 + (X1 - X0) * (ms - lo) / (hi - lo);
  const clock = ms => 0.6 + (ms - lo) / (hi - lo) * 7.6;
  const ms = lo + Math.max(0, Math.min(1, (now - 0.6) / 7.6)) * (hi - lo);
  const dbY = small ? 96 : 72, row0 = small ? 168 : 136, rh = small ? 30 : 24;
  const last = row0 + (ROWS.length - 1) * rh;
  const base = last + 36, H = base + (small ? 112 : 96);
  let s = '';
  s += text(small ? X0 : X0 - 16, small ? dbY - 26 : dbY + 6, 'Database', { size: 17, colour: '--muted', anchor: small ? 'start' : 'end' });
  s += path(`M${X0} ${dbY}H${X1}`, { colour: '--line', width: 1, opacity: 0.5 });
  if (!small) s += text(X0 - 16, row0 + 6, 'Requests,', { size: 17, colour: '--muted', anchor: 'end' }) + text(X0 - 16, row0 + 28, 'head starts', { size: 15, colour: '--muted', anchor: 'end' });
  else s += text(X0, row0 - 30, 'Requests, head starts', { size: 17, colour: '--muted', anchor: 'start' });
  // The old card's expiry.
  s += path(`M${x(0)} ${dbY - 26}V${base}`, { colour: '--muted', width: 1.4, dash: '5 5' });
  s += text(x(0) + 6, dbY - 30, small ? 'old expiry' : 'old card would expire', { size: 15, colour: '--muted', anchor: 'start' });
  // The refresh build.
  if (ms >= WIN) {
    s += `<rect x="${x(WIN).toFixed(1)}" y="${dbY - 5}" width="${(x(Math.min(ms, SAVED)) - x(WIN)).toFixed(1)}" height="10" rx="5" fill="var(${DB})"/>`;
    if (ms >= SAVED) {
      s += chip(x(SAVED), dbY - 30, 'new card saved', CARD, { size: small ? 15 : 15, anchor: small ? 'middle' : 'middle' });
      s += path(`M${x(SAVED)} ${dbY + 10}V${base}`, { colour: CARD, width: 1.3, dash: '2 5' });
      s += pulse(now, clock(SAVED), x(SAVED), dbY, CARD, 10);
    }
  }
  ROWS.forEach(([at, head], i) => {
    if (ms < at) return;
    const y = row0 + i * rh;
    if (head === null) {
      s += disc(x(at), y, CARD, 5);
      if (i === 8) s += small ? text(x(at) - 12, y + 5, 'new card: hit', { size: 14, colour: CARD, anchor: 'end' }) : text(x(at) + 12, y + 5, 'new card: plenty of time left', { size: 14, colour: CARD, anchor: 'start' });
      return;
    }
    s += disc(x(at), y, '--ink', 5);
    const p = phase(now, clock(at), clock(at) + 0.5);
    const tip = at + head * p;
    const wins = at + head >= 0;
    const colour = wins ? TOKEN : '--muted';
    s += path(`M${x(at) + 6} ${y}H${x(tip)}`, { colour, width: wins ? 2.2 : 1.6 });
    if (p > 0.2) s += path(`M${x(tip) - 6} ${y - 4}L${x(tip)} ${y}L${x(tip) - 6} ${y + 4}`, { colour, width: wins ? 2.2 : 1.6 });
    if (p >= 1 && wins) {
      const label = at === WIN ? 'reaches past: refreshes' : 'reaches past: already claimed';
      s += text(x(at) - 12, y + 5, small ? (at === WIN ? 'refreshes' : 'claimed') : label, { size: 14, weight: 600, colour: at === WIN ? '--ink' : '--muted', anchor: 'end' });
    }
  });
  s += axis(X0, X1, base, [-48, -32, -16, 0], x, v => v ? `${String(v).replace('-', '−')} ms` : '0', { size: small ? 15 : 15 });
  s += outcome(now, 8.6, W, H, ['Refreshed 16 ms before expiry: nobody missed', 'Refreshed early: nobody missed'], small);
  return svg(s, small, W, H);
}
export const early = makeScene({
  title: 'Probabilistic early refresh',
  duration: ED * 1000,
  draw: drawEarly,
  alt: 'Requests for the mug arrive every 4 ms in the last 48 ms of its card. Each draws a random head start, drawn as an arrow; most are short and fall before the expiry. The one at 36 ms before expiry draws 40 ms, reaches past it and refreshes the card, which is saved 16 ms before the old one would have expired. One later arrow also reaches past, but finds the refresh already claimed. Requests after the save hit the new card.',
  textAlternative: 'Each request in the card’s last moments adds a random head start, usually less than one build time, to the time now. Most head starts fall short of the expiry. One, drawn 36 ms before expiry, reaches past it, so that request refreshes the card in the background; the new card is saved 16 ms before the old one would have expired. A second request also reaches past the expiry but finds the refresh already claimed, so it does nothing. Nobody misses.',
  caption: 'Each request draws a random head start, scaled by the 20 ms build time. The first whose head start reaches past the expiry refreshes the card early, and a later one finds the refresh already claimed.',
});

// ---- Expiry jitter ---------------------------------------------------------------------
const waves = { together: expiryWaves({ jitter: 0 }), jitter: expiryWaves({ jitter: 0.1 }) };
const JD = 10;
function drawJitter(t, variant, small) {
  const counts = waves[variant] ?? waves.together;
  const now = t * JD;
  const W = small ? 440 : 760;
  const X0 = small ? 60 : 110, X1 = small ? 420 : 720;
  const top = small ? 70 : 60, base = small ? 330 : 300, H = base + (small ? 110 : 96);
  const x = sec => X0 + (X1 - X0) * sec / counts.length;
  const y = n => base - (base - top) * n / 2000;
  const sweep = Math.max(0, Math.min(1, (now - 0.6) / 7.4)) * counts.length;
  let s = '';
  s += path(`M${X0} ${top - 8}V${base}`, { colour: '--muted', width: 1.2 });
  for (const v of [0, 1000, 2000]) {
    s += path(`M${X0 - 6} ${y(v)}H${X0}`, { colour: '--muted', width: 1.2 });
    s += text(X0 - 10, y(v) + 6, v.toLocaleString('en-GB'), { size: small ? 15 : 16, colour: '--muted', anchor: 'end' });
  }
  s += text(X0, top - 26, small ? 'cards expiring each second' : 'cards expiring in each second', { size: 16, colour: '--muted', anchor: 'start' });
  const bw = (X1 - X0) / counts.length * 0.8;
  counts.forEach((n, sec) => {
    if (sec > sweep || !n) return;
    const h = Math.max(1.5, base - y(n));
    s += `<rect x="${(x(sec) + 0.1 * bw).toFixed(1)}" y="${(base - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" fill="var(${DB})"/>`;
  });
  s += axis(X0, X1, base, [0, 30, 60, 90], x, v => v ? `${v} s` : '0', { size: small ? 15 : 16 });
  const peak = Math.max(...counts);
  if (sweep >= 34) {
    const first = counts.slice(25, 35), at = 25 + first.indexOf(Math.max(...first));
    s += text(x(at) + (small ? 10 : 12), y(Math.max(...first)) + (variant === 'jitter' ? -10 : 18), variant === 'jitter' ? `busiest second: ${Math.max(...first)}` : `${Math.max(...first).toLocaleString('en-GB')} in one second`, { size: small ? 15 : 16, weight: 600, anchor: 'start' });
  }
  const lines = {
    together: ['All 2,000 expire in one second, and still bunch together a lifetime later', '2,000 at once, then bunched again'],
    jitter: [`Lifetimes of 27–30 s: at most ${peak} in any second`, `Jittered: at most ${peak} a second`],
  };
  s += outcome(now, 8.4, W, H, lines[variant] ?? lines.together, small);
  return svg(s, small, W, H);
}
export const jitter = makeScene({
  title: 'Expiry jitter',
  duration: JD * 1000,
  defaultVariant: 'together',
  actions: [{ value: 'together', label: 'Same lifetime' }, { value: 'jitter', label: 'Jittered lifetime' }],
  draw: drawJitter,
  alt: 'A histogram of expiries per second over 100 seconds for 2,000 cards saved within one second. With the same 30-second lifetime, all 2,000 expire in the same second at 30 seconds, and nearly all again within a few seconds around 60 and 90 seconds.',
  altFor: v => v === 'jitter'
    ? 'A histogram of expiries per second for the same 2,000 cards with lifetimes drawn between 27 and 30 seconds. The first wave spreads over three seconds, with about 670 in the busiest, and each later wave is lower and wider.'
    : 'A histogram of expiries per second over 100 seconds for 2,000 cards saved within one second. With the same 30-second lifetime, all 2,000 expire in the same second at 30 seconds, and nearly all again within a few seconds around 60 and 90 seconds.',
  textAlternative: 'In a model of 2,000 cards saved within one second and refilled by their next reader, about half a second after each expiry: with the same 30-second lifetime, all 2,000 expire in one second 30 seconds later, and the refilled cards expire together again around 60 and 90 seconds. With lifetimes drawn between 27 and 30 seconds, the first wave spreads over three seconds with about 670 in the busiest, and later waves are lower and wider.',
  caption: 'Two thousand cards saved within one second, each refilled by its next reader after it expires. With the same lifetime they keep expiring together, and with jitter they spread out a little more each cycle.',
});

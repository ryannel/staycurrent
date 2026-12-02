// Figure 3. Replaying a short stretch of the request log, with the changes from the same
// period, through an imaginary cache with a 30-second life. Each request is checked
// against the table of expiry times; a change deletes its key's copy.
import { chip, ease, makeScene, path, phase, pulse, svg, text } from '../bounce/ink.mjs';

const D = 13, LIFE = 30;
export const log = [[0, 'request', 'mug'], [4, 'request', 'bowl'], [5, 'request', 'mug'], [12, 'request', 'bowl'], [14, 'change', 'mug'], [21, 'request', 'mug'], [31, 'request', 'mug'], [33, 'request', 'bowl'], [40, 'request', 'bowl'], [48, 'request', 'vase'], [52, 'request', 'mug']];
// The replay itself, as in the article's code.
// Each miss also records why there was no live copy: the key's first request, a copy that
// had expired, or one a change deleted.
export function outcomes(entries = log, life = LIFE) {
  const expires = {}, deleted = new Set();
  return entries.map(([at, kind, key]) => {
    if (kind === 'change') { delete expires[key]; deleted.add(key); return { at, key, change: true, expires: { ...expires } }; }
    const hit = (expires[key] ?? -1) > at;
    const reason = hit ? null : deleted.has(key) ? 'deleted' : expires[key] === undefined ? 'first' : 'expired';
    if (!hit) { expires[key] = at + life; deleted.delete(key); }
    return { at, key, hit, reason, expires: { ...expires } };
  });
}
const rows = outcomes();
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const STEP = 1.0, FIRST = 0.6;

function draw(t, _v, small) {
  const now = t * D;
  const W = small ? 440 : 760;
  const done = rows.filter((_, i) => now >= FIRST + i * STEP + 0.5).length;
  const current = Math.min(rows.length - 1, Math.max(0, Math.floor((now - FIRST) / STEP)));
  const showing = now >= FIRST;
  const lineH = small ? 30 : 32, top = small ? 76 : 70;
  let s = '';
  s += text(small ? 24 : 40, 34, 'The log', { size: 19, weight: 600, anchor: 'start' });
  const TX = small ? 24 : 470, TY = small ? top + rows.length * lineH + 60 : 70;
  s += text(TX, small ? TY - 36 : 34, small ? 'Copies (30 s life)' : 'Copies, each kept for 30 s', { size: 19, weight: 600, anchor: 'start' });
  rows.forEach((r, i) => {
    const y = top + i * lineH;
    const at = FIRST + i * STEP;
    if (now < at) return;
    const p = ease(phase(now, at, at + 0.35));
    const active = showing && i === current && done <= i;
    s += text(small ? 24 : 40, y + 6, clock(r.at), { size: 17, colour: '--muted', anchor: 'start', opacity: p });
    s += text(small ? 80 : 100, y + 6, r.change ? `review of the ${r.key}` : `card:north:${r.key}`, { size: 17, weight: active ? 600 : 400, anchor: 'start', opacity: p, colour: r.change ? '--muted' : '--ink' });
    if (now >= at + 0.5) {
      const label = r.change ? 'delete' : r.hit ? 'hit' : 'miss';
      const colour = r.change ? '--ink' : r.hit ? '--cache' : '--miss';
      s += chip(small ? 300 : 290, y, label, colour, { size: 15, anchor: 'start', dash: r.change ? '3 4' : '' });
      s += pulse(now, at + 0.5, small ? 318 : 310, y, colour, 10, 0.5);
      if (r.reason) s += text(small ? 360 : 350, y + 6, r.reason, { size: 14, colour: '--muted', anchor: 'start', opacity: ease(phase(now, at + 0.5, at + 0.8)) });
    }
  });
  // The table of expiry times, as it stands after the latest line was checked, read at the
  // time of the line being checked now: a copy whose time has passed shows as expired
  // before the miss replaces it.
  const state = done ? rows[done - 1] : null;
  const nowAt = showing ? rows[current].at : 0;
  ['mug', 'bowl', 'vase'].forEach((key, j) => {
    const y = (small ? TY : TY + 34) + j * (small ? 40 : 46);
    const until = state?.expires[key];
    s += text(TX, y + 6, key, { size: 18, weight: 600, anchor: 'start' });
    if (until !== undefined) {
      const alive = until > nowAt;
      s += chip(TX + (small ? 64 : 70), y, `until ${clock(until)}`, alive ? '--cache' : '--muted', { size: 15, anchor: 'start', dash: alive ? '' : '3 4' });
      if (!alive) s += text(TX + (small ? 198 : 206), y + 6, 'expired', { size: 15, colour: '--muted', anchor: 'start' });
    } else s += text(TX + (small ? 64 : 70), y + 6, state?.change && state.key === key ? 'deleted' : 'no copy', { size: 15, colour: '--muted', anchor: 'start' });
  });
  if (showing) s += text(TX, (small ? TY : TY + 34) + 3 * (small ? 40 : 46) + 4, `now ${clock(nowAt)}`, { size: 16, colour: '--muted', anchor: 'start' });
  if (!small && showing && done < rows.length) {
    const y = top + current * lineH;
    s += path(`M${414} ${y}Q${440} ${y} ${TX - 8} ${TY + 34 + ['mug', 'bowl', 'vase'].indexOf(rows[current].key) * 46}`, { colour: '--line', width: 1.2, dash: '3 4' });
  }
  const seen = rows.slice(0, done).filter(r => !r.change);
  const hits = seen.filter(r => r.hit).length;
  const ty = small ? TY + 3 * 40 + 52 : top + rows.length * lineH + 30;
  if (seen.length) s += text(small ? 24 : 40, ty, `${hits} ${hits === 1 ? 'hit' : 'hits'} in ${seen.length} ${seen.length === 1 ? 'request' : 'requests'}`, { size: small ? 19 : 20, weight: 600, anchor: 'start' });
  if (done === rows.length) s += text(small ? 24 : TX, small ? ty + 30 : ty, `a hit ratio of ${Math.round(100 * hits / seen.length)}%`, { size: small ? 17 : 18, colour: '--muted', anchor: 'start' });
  return svg(s, small, W, ty + (small ? 50 : 26));
}

export const replay = makeScene({
  title: 'Replaying the log',
  duration: D * 1000,
  draw,
  alt: 'Ten requests and one review replayed through a cache with a 30-second life. Four requests hit and six miss.',
  textAlternative: 'The log lists ten requests and one review. At 0:00 the mug misses and its copy is kept until 0:30. At 0:04 the bowl misses, kept until 0:34. At 0:05 the mug hits. At 0:12 the bowl hits. At 0:14 someone reviews the mug, which changes the rating on its card, so the mug’s copy is deleted. At 0:21 the mug misses, because it has no copy, and a new copy is kept until 0:51. At 0:31 the mug hits. At 0:33 the bowl hits, just before its copy expires. At 0:40 the bowl misses, because its copy expired at 0:34, and a new copy is kept until 1:10. At 0:48 the vase misses on its first request. At 0:52 the mug misses, because its copy expired at 0:51. Four hits in ten requests, a hit ratio of 40%.',
  caption: 'Each request is checked against when its key’s copy would expire, and each change deletes a copy. The review at 0:14 ends the mug’s first copy early; the bowl just catches its copy at 0:33, and by 0:40 that copy has expired. The vase, asked for once, has nothing to hit.',
});

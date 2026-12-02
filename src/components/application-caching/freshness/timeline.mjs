// Timeline lanes for Freshness and invalidation's figures, in the overview's ink
// (bounce/ink.mjs). Started from lanes.mjs, which Caching with Redis and Operating a
// cache still share; this copy adds what this article's figures need (brackets, ticks,
// thin tracks, marks below a lane, larger phone text) without changing theirs.
//
// A scene lists what happens on each lane at fractions of its timeline; the drawing is
// revealed left to right as the clock runs, then settles with the whole story and its
// outcome on screen. Clocks illustrate order, not measured durations.
//
// Items, each with positions as fractions of the timeline (0…1). Any item may carry
// `small: { … }`, fields that replace its own on the phone layout, or `only: 'small'`
// or `only: 'large'` to be drawn on one layout:
//   { bar: lane, from, to, colour, label?, labelColour?, thin?, track?, dash? }
//        a value held over time; `thin` draws an earlier value at half height, and
//        `track` a dashed line, for waiting or an entry nobody reads; both keep full
//        colour, so they keep their contrast
//   { event: lane, at, label, colour, dash?, anchor? } a chip on the lane
//   { link: [fromLane, toLane], at, to?, colour?, dash? }  a connector; curved when `to` is later
//   { mark: lane, at, label, colour?, anchor?, below?, dx? } small text beside the lane
//   { span: lane, from, to, label }                a bracket measuring a gap, above the lane
//   { ticks: lane, from, to, n, colour }           n short strokes across a lane, revealed in turn
//   { skip: at, label }                            a break in time across every lane
import { bar, chip, makeScene, path, pulse, svg, text } from '../bounce/ink.mjs';

// The miss colour is kept for misses and wrong answers; reads and requests use blue.
export const STALE = '--miss', GOOD = '--cache', READ = '--c1';
const START = 0.6, SPAN = 8; // the timeline is revealed over 8 of the scene's 10 seconds

export function laneScene({ title, lanes, variants, defaultVariant, actions, alts, caption, textAlternative, height, smallNames = 'end' }) {
  const D = 10;
  function draw(t, variant, small) {
    const v = variants[variant] ?? variants[defaultVariant];
    const now = t * D;
    const W = small ? 440 : 760;
    const X0 = small ? 24 : 190, X1 = small ? 416 : 730;
    const gap = small ? (height?.small ?? 112) : (height?.large ?? 86);
    const top = small ? 92 : 64;
    const y = Object.fromEntries(lanes.map(([id], i) => [id, top + i * gap]));
    const H = top + (lanes.length - 1) * gap + (small ? 100 : 78) + (small ? height?.bottomSmall ?? 0 : height?.bottom ?? 0);
    const u = f => X0 + (X1 - X0) * f;
    const reveal = Math.min(1, Math.max(0, (now - START) / SPAN));
    const shown = f => reveal >= f;
    const clock = f => START + f * SPAN;
    const cut = f => u(Math.min(f, reveal));
    const cs = small ? 18 : 15, ms = small ? 17 : 15;
    const labelY = lane => small ? y[lane] + 32 : y[lane] - 29;
    let lines = '', chips = '';
    // On the phone, lane names sit above their lanes; each goes at the right edge, or
    // the left, or the widest gap, wherever no connector passes through it.
    const crossings = id => v.items.map(it => it.small ? { ...it, ...it.small } : it).filter(it => it.link).flatMap(it => {
      const ya = y[it.link[0]], yb = y[it.link[1]];
      const lo = Math.min(ya, yb), hi = Math.max(ya, yb), top = y[id] - 48, bottom = y[id] - 16;
      return hi > top && lo < bottom ? [[Math.min(u(it.at), u(it.to ?? it.at)) - 6, Math.max(u(it.at), u(it.to ?? it.at)) + 6]] : [];
    });
    const nameAt = (id, name) => {
      const w = name.length * 17 * 0.52, blocked = crossings(id);
      const free = (a, b) => blocked.every(([p, q]) => q < a || p > b);
      const first = smallNames === 'start' ? [X0, 'start'] : [X1, 'end'];
      const second = smallNames === 'start' ? [X1, 'end'] : [X0, 'start'];
      for (const [x, anchor] of [first, second]) if (free(anchor === 'end' ? x - w : x, anchor === 'end' ? x : x + w)) return [x, anchor];
      for (let x = X0; x + w <= X1; x += 8) if (free(x, x + w)) return [x, 'start'];
      return first;
    };
    for (const [id, full, phoneName] of lanes) {
      const name = small ? phoneName ?? full : full; // a lane may have a shorter phone name
      const [nx, anchor] = small ? nameAt(id, name) : [0, 'end'];
      lines += small
        ? text(nx, y[id] - 30, name, { size: 17, colour: '--muted', anchor })
        : text(X0 - 22, y[id] + 6, name, { size: 18, colour: '--muted', anchor: 'end' });
      lines += path(`M${X0} ${y[id]}H${X1}`, { colour: '--line', width: 1, opacity: 0.5 });
    }
    // Time runs left to right; a break in time carries its own label instead.
    if (!small && !v.items.some(it => it.skip !== undefined)) lines += text(X1, top - 38, 'time →', { size: 15, colour: '--muted', anchor: 'end' });
    for (const raw of v.items) {
      if (raw.only && raw.only !== (small ? 'small' : 'large')) continue; // drawn on one layout only
      const it = small && raw.small ? { ...raw, ...raw.small } : raw; // phone-only overrides
      if (it.bar) {
        if (!shown(it.from)) continue;
        lines += it.track
          ? path(`M${u(it.from)} ${y[it.bar]}H${Math.max(u(it.from), cut(it.to))}`, { colour: it.colour, width: 3, dash: it.dash ?? '7 5' })
          : bar(u(it.from), cut(it.to), y[it.bar], it.colour, it.thin ? 5 : 10, it.opacity ?? 1);
        if (it.label) chips += chip(u(it.from) + (it.from > 0 ? 6 : 0), labelY(it.bar), it.label, it.labelColour ?? it.colour, { size: cs, anchor: 'start', dash: it.labelDash ?? '' });
      } else if (it.link) {
        const [a, b] = it.link, end = it.to ?? it.at;
        if (!shown(end)) continue;
        const ya = y[a], yb = y[b], dir = yb > ya ? 1 : -1;
        const y1 = ya + dir * 15, y2 = yb - dir * 15;
        const d = it.to === undefined ? `M${u(it.at)} ${y1}V${y2}` : `M${u(it.at)} ${y1}Q${u(it.at)} ${(y1 + y2) / 2} ${u(end)} ${y2}`;
        lines += path(d, { colour: it.colour ?? '--muted', width: 1.6, dash: it.dash ?? '' });
        lines += pulse(now, clock(end), u(end), yb, it.colour ?? '--muted', 7);
      } else if (it.event) {
        if (!shown(it.at)) continue;
        chips += chip(u(it.at), y[it.event], it.label, it.colour, { size: cs, dash: it.dash ?? '', anchor: it.anchor ?? 'middle' });
        lines += pulse(now, clock(it.at), u(it.at), y[it.event], it.colour, 16);
      } else if (it.mark) {
        if (!shown(it.at)) continue;
        const below = it.below ?? false;
        const my = small ? y[it.mark] + (below ? 34 : -34) + (it.dy ?? 0) : y[it.mark] + (below ? 34 : -20) + (it.dy ?? 0);
        chips += text(u(it.at) + (it.dx ?? 0), my, it.label, { size: ms, colour: it.colour ?? '--muted', anchor: it.anchor ?? 'middle', weight: it.weight ?? 400 });
      } else if (it.span) {
        if (!shown(it.to)) continue;
        const sy = y[it.span] - (small ? 34 : 30) + (it.dy ?? 0), a = u(it.from) + 4, b = u(it.to) - 4;
        lines += path(`M${a} ${sy + 5}V${sy}H${b}V${sy + 5}`, { colour: '--muted', width: 1.3 });
        chips += text((a + b) / 2, sy - 7, it.label, { size: ms, colour: '--muted' });
      } else if (it.ticks) {
        const half = small ? 11 : 10;
        for (let i = 0; i < it.n; i++) {
          const f = it.from + (it.to - it.from) * (i + 0.5) / it.n;
          if (!shown(f)) break;
          lines += path(`M${u(f)} ${y[it.ticks] - half}V${y[it.ticks] + half}`, { colour: it.colour, width: it.width ?? 1.6 });
        }
      } else if (it.skip !== undefined) {
        if (!shown(it.skip)) continue;
        const x = u(it.skip);
        for (const [id] of lanes) lines += `<rect x="${x - 5}" y="${y[id] - 8}" width="10" height="16" fill="var(--color-surface)"/>` + path(`M${x - 7} ${y[id] + 7}L${x - 1} ${y[id] - 7}M${x + 1} ${y[id] + 7}L${x + 7} ${y[id] - 7}`, { colour: '--muted', width: 1.2 });
        chips += text(x, top - (small ? 66 : 38), it.label ?? '30 s pass', { size: ms, colour: '--muted' });
      }
    }
    if (now >= clock(1) + 0.2) chips += text(W / 2, H - (small ? 22 : 16), v.outcome[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 });
    return svg(lines + chips, small, W, H);
  }
  return makeScene({
    title, duration: D * 1000, defaultVariant, actions, draw,
    alt: alts[defaultVariant], altFor: key => alts[key] ?? alts[defaultVariant],
    textAlternative, caption,
  });
}

// Timeline lanes for Freshness and invalidation, in the overview's ink (bounce/ink.mjs).
// A scene lists what happens on each lane at fractions of its timeline; the drawing is
// revealed left to right as the clock runs, then settles with the whole story and its
// outcome on screen. Clocks illustrate order, not measured durations.
//
// Items, each with positions as fractions of the timeline (0…1):
//   { bar: lane, from, to, colour, label?, labelColour?, opacity?, dash? }  a value held over time
//   { event: lane, at, label, colour }       a chip on the lane (a commit, a delete, a read)
//   { link: [fromLane, toLane], at, to?, colour?, dash? }  a connector; curved when `to` is later
//   { mark: lane, at, label, colour? }       small muted text beside the lane
//   { skip: at, label }                      a break in time across every lane
import { bar, chip, makeScene, path, pulse, svg, text } from '../bounce/ink.mjs';

export const STALE = '--miss', GOOD = '--cache';
const START = 0.6, SPAN = 8; // the timeline is revealed over 8 of the scene's 10 seconds

export function laneScene({ title, lanes, variants, defaultVariant, actions, alts, caption, textAlternative, height }) {
  const D = 10;
  function draw(t, variant, small) {
    const v = variants[variant] ?? variants[defaultVariant];
    const now = t * D;
    const W = small ? 440 : 760;
    const X0 = small ? 24 : 190, X1 = small ? 416 : 730;
    const gap = small ? (height?.small ?? 108) : (height?.large ?? 86);
    const top = small ? 88 : 64;
    const y = Object.fromEntries(lanes.map(([id], i) => [id, top + i * gap]));
    const H = top + (lanes.length - 1) * gap + (small ? 96 : 78);
    const u = f => X0 + (X1 - X0) * f;
    const reveal = Math.min(1, Math.max(0, (now - START) / SPAN));
    const shown = f => reveal >= f;
    const clock = f => START + f * SPAN;
    const cut = f => u(Math.min(f, reveal));
    const cs = small ? 17 : 15;
    const labelY = lane => small ? y[lane] + 31 : y[lane] - 29;
    let lines = '', chips = '';
    for (const [id, name] of lanes) {
      lines += small
        ? text(X1, y[id] - 28, name, { size: 17, colour: '--muted', anchor: 'end' })
        : text(X0 - 22, y[id] + 6, name, { size: 18, colour: '--muted', anchor: 'end' });
      lines += path(`M${X0} ${y[id]}H${X1}`, { colour: '--line', width: 1, opacity: 0.5 });
    }
    if (!small) lines += text(X1, top - 38, 'time →', { size: 15, colour: '--muted', anchor: 'end' });
    for (const it of v.items) {
      if (it.bar) {
        if (!shown(it.from)) continue;
        lines += bar(u(it.from), cut(it.to), y[it.bar], it.colour, 10, it.opacity ?? 1);
        if (it.label) chips += chip(u(it.from) + (it.from > 0 ? 6 : 0), labelY(it.bar), it.label, it.labelColour ?? it.colour, { size: cs, anchor: 'start', dash: it.dash ?? '' });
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
        chips += chip(u(it.at), y[it.event], it.label, it.colour, { size: cs, dash: it.dash ?? '' });
        lines += pulse(now, clock(it.at), u(it.at), y[it.event], it.colour, 16);
      } else if (it.mark) {
        if (!shown(it.at)) continue;
        chips += text(u(it.at), small ? y[it.mark] + 30 : y[it.mark] - 20, it.label, { size: small ? 16 : 15, colour: it.colour ?? '--muted', anchor: it.anchor ?? 'middle' });
      } else if (it.skip !== undefined) {
        if (!shown(it.skip)) continue;
        const x = u(it.skip);
        for (const [id] of lanes) lines += `<rect x="${x - 5}" y="${y[id] - 8}" width="10" height="16" fill="var(--color-surface)"/>` + path(`M${x - 7} ${y[id] + 7}L${x - 1} ${y[id] - 7}M${x + 1} ${y[id] + 7}L${x + 7} ${y[id] - 7}`, { colour: '--muted', width: 1.2 });
        chips += text(x, top - (small ? 64 : 38), it.label ?? '30 s pass', { size: 15, colour: '--muted' });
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

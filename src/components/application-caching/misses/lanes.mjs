// Timeline lanes for Handling cache misses, in the overview's ink (bounce/ink.mjs).
// A scene lists what happens on each lane at times in its own unit (ms or s); the drawing
// is revealed left to right as the clock runs, then settles with the whole story and its
// outcome on screen. Clocks illustrate order and proportion, not measured durations.
//
// Items (times in the scene's unit, 0…span):
//   { bar: lane, from, to, colour, label?, labelAt?, opacity?, dash?, h? }   something held over time
//   { event: lane, at, label, colour, dash? }   a chip on the lane (a read, a save, a refusal)
//   { link: [fromLane, toLane], at, to?, colour?, dash? }   a connector, curved when `to` is later
//   { mark: lane, at, label, colour?, anchor?, below? }   small text beside the lane
// Any item with a label may also carry `phone`, a shorter label for the phone layout.
//   { ticks: lane, from, to, every, colour? }   short strokes: a waiter looking again
//   { dot: lane, at, colour, r? }   a flat disc: one request
//   { vline: at, label?, colour?, dash? }   a line across every lane (an expiry, a lease lapsing)
import { bar, chip, chipWidth, disc, makeScene, path, pulse, svg, text } from '../bounce/ink.mjs';

const START = 0.6, SPAN = 8; // the timeline is revealed over 8 of the scene's 10 seconds
const r1 = n => Math.round(n * 10) / 10;

export function laneScene({ title, lanes, span, axis, unit = 'ms', variants, defaultVariant, actions, alts, caption, textAlternative, gap: gaps, labelWidth = 150 }) {
  const D = 10;
  function draw(t, variant, small) {
    const v = variants[variant] ?? variants[defaultVariant];
    const now = t * D;
    const W = small ? 440 : 760;
    const X0 = small ? 24 : 20 + labelWidth, X1 = small ? 404 : 716;
    const gap = small ? (gaps?.small ?? 96) : (gaps?.large ?? 78);
    const top = small ? 92 : 70;
    const y = Object.fromEntries(lanes.map(([id], i) => [id, top + i * gap]));
    const last = top + (lanes.length - 1) * gap;
    const axisY = last + (small ? 52 : 44);
    const H = axisY + (axis ? 46 : 0) + (small ? 70 : 60);
    const u = f => X0 + (X1 - X0) * f / span;
    const reveal = Math.min(1, Math.max(0, (now - START) / SPAN)) * span;
    const shown = f => reveal >= f;
    const clock = f => START + f / span * SPAN;
    const cut = f => u(Math.min(f, reveal));
    const cs = small ? 17 : 15;
    const labelY = lane => small ? y[lane] + 30 : y[lane] - 27;
    let lines = '', chips = '';
    for (const [id, name] of lanes) {
      lines += small
        ? text(X0, y[id] - 26, name, { size: 17, colour: '--muted', anchor: 'start' })
        : text(X0 - 20, y[id] + 6, name, { size: 17, colour: '--muted', anchor: 'end' });
      lines += path(`M${X0} ${y[id]}H${X1}`, { colour: '--line', width: 1, opacity: 0.5 });
    }
    if (axis) {
      lines += path(`M${X0} ${axisY}H${X1}`, { colour: '--muted', width: 1.2 });
      for (const a of axis) {
        lines += path(`M${r1(u(a))} ${axisY}V${axisY + 6}`, { colour: '--muted', width: 1.2 });
        lines += text(u(a), axisY + 26, a ? `${a} ${unit}` : '0', { size: small ? 16 : 15, colour: '--muted' });
      }
    }
    for (const it of v.items) {
      if (it.vline !== undefined) {
        if (!shown(it.vline)) continue;
        const x = u(it.vline);
        lines += path(`M${r1(x)} ${top - 30}V${last + 18}`, { colour: it.colour ?? '--muted', width: 1.3, dash: it.dash ?? '5 5' });
        if (it.label) chips += text(x + (it.anchor === 'end' ? -6 : 6), top - (small ? 52 : 36), it.label, { size: small ? 16 : 15, colour: it.colour ?? '--muted', anchor: it.anchor ?? 'start' });
      } else if (it.bar) {
        if (!shown(it.from)) continue;
        lines += bar(u(it.from), cut(it.to), y[it.bar], it.colour, it.h ?? 10, it.opacity ?? 1);
        const lab = small ? (it.phone ?? it.label) : it.label;
        if (lab) chips += chip(u(it.labelAt ?? it.from), labelY(it.bar), lab, it.labelColour ?? it.colour, { size: cs, anchor: 'start', dash: it.dash ?? '' });
      } else if (it.ticks) {
        for (let f = it.from; f <= it.to + 1e-9 && shown(f); f += it.every) lines += path(`M${r1(u(f))} ${y[it.ticks] - 7}V${y[it.ticks] + 7}`, { colour: it.colour ?? '--muted', width: 1.4 });
      } else if (it.dot) {
        if (!shown(it.at)) continue;
        lines += disc(u(it.at), y[it.dot], it.colour, it.r ?? 6);
      } else if (it.link) {
        const [a, b] = it.link, end = it.to ?? it.at;
        if (!shown(end)) continue;
        const ya = y[a], yb = y[b], dir = yb > ya ? 1 : -1;
        const y1 = ya + dir * 14, y2 = yb - dir * 14;
        const d = it.to === undefined ? `M${r1(u(it.at))} ${y1}V${y2}` : `M${r1(u(it.at))} ${y1}Q${r1(u(it.at))} ${(y1 + y2) / 2} ${r1(u(end))} ${y2}`;
        lines += path(d, { colour: it.colour ?? '--muted', width: 1.5, dash: it.dash ?? '' });
        lines += pulse(now, clock(end), u(end), yb, it.colour ?? '--muted', 6);
      } else if (it.event) {
        if (!shown(it.at)) continue;
        // Keep a chip inside the drawing when its moment is near either edge.
        const lab = small ? (it.phone ?? it.label) : it.label;
        const w = chipWidth(lab, cs), cx = Math.min(W - 6 - w / 2, Math.max(6 + w / 2, u(it.at)));
        chips += chip(cx, y[it.event], lab, it.colour, { size: cs, dash: it.dash ?? '' });
        lines += pulse(now, clock(it.at), u(it.at), y[it.event], it.colour, 14);
      } else if (it.mark) {
        if (!shown(it.at)) continue;
        const below = it.below ?? small;
        chips += text(u(small ? (it.phoneAt ?? it.at) : it.at), below ? y[it.mark] + 30 : y[it.mark] - 18, small ? (it.phone ?? it.label) : it.label, { size: small ? 16 : 15, colour: it.colour ?? '--muted', anchor: (small ? it.phoneAnchor : undefined) ?? it.anchor ?? 'middle' });
      }
    }
    if (now >= clock(span) + 0.2) chips += text(W / 2, H - (small ? 22 : 18), v.outcome[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 });
    return svg(lines + chips, small, W, H);
  }
  return makeScene({
    title, duration: D * 1000, defaultVariant, actions, draw,
    alt: alts[defaultVariant], altFor: key => alts[key] ?? alts[defaultVariant],
    textAlternative, caption,
  });
}

// A timeline of lanes for "Versioned cache fills": one lane per role (the price change,
// the database, the cache, each server), with bars for what a lane holds and chips for
// what happens. A playhead reveals the schedule once, then the figure settles on the
// whole story with its outcome line. Desktop and phone get their own layouts.
// Times are a scene's own units (usually ms); the choreography illustrates order.
import { bar, chip, chipWidth, clamp, path, pulse, svg, text } from '../bounce/ink.mjs';

export const REVEAL = [0.6, 8.4]; // seconds of the scene clock over which the schedule is revealed

/**
 * spec: {
 *   span: [t0, t1], lanes: [{ id, name, phone? }],
 *   items: [
 *     { kind: 'bar', lane, from, to, colour, label?, ghost?, open? },
 *     { kind: 'chip', lane, at, label, colour, place?: 'on'|'above', dx?, phoneDx? },
 *     { kind: 'link', at, from, to, colour, dash?, toAt? },
 *   ],
 *   ticks?: [values], tick?: v => label, outcome: [desktop, phone], duration?
 * }
 */
export function laneDraw(spec) {
  const D = (spec.duration ?? 10000) / 1000;
  return (t, small) => {
    const now = clamp(t) * D;
    const [t0, t1] = spec.span;
    const r = clamp((now - REVEAL[0]) / (REVEAL[1] - REVEAL[0]));
    const head = t0 + (t1 - t0) * r;
    const W = small ? 440 : 760;
    const X0 = small ? 24 : 168, X1 = small ? 416 : 736;
    const x = v => X0 + (X1 - X0) * (Math.min(Math.max(v, t0), t1) - t0) / (t1 - t0);
    const gap = small ? 92 : 70, top = small ? 64 : 44;
    const laneY = {};
    spec.lanes.forEach((l, i) => { laneY[l.id] = top + i * gap; });
    const last = top + (spec.lanes.length - 1) * gap;
    const cs = small ? 17 : 15;
    const shown = at => head >= at;
    // A chip's left edge, kept inside the drawing whatever its anchor.
    const inside = (cx, label, anchor) => {
      const w = chipWidth(label, cs);
      const left = anchor === 'middle' ? cx - w / 2 : anchor === 'end' ? cx - w : cx;
      return Math.min(Math.max(left, 3), W - 3 - w);
    };
    const clock = at => REVEAL[0] + (at - t0) / (t1 - t0) * (REVEAL[1] - REVEAL[0]);
    let under = '', over = '';
    for (const l of spec.lanes) {
      const y = laneY[l.id];
      under += small
        ? (spec.phoneNames === 'end'
          ? text(X1, y - 24, l.phone ?? l.name, { size: 17, colour: '--muted', anchor: 'end' })
          : text(X0, y - 24, l.phone ?? l.name, { size: 17, colour: '--muted', anchor: 'start' }))
        : text(X0 - 18, y + 6, l.name, { size: 17, colour: '--muted', anchor: 'end' });
      under += path(`M${X0} ${y}H${X1}`, { colour: '--line', width: 1, opacity: 0.5 });
    }
    for (const it of spec.items) {
      if (it.kind === 'bar') {
        if (!shown(it.from)) continue;
        const y = laneY[it.lane];
        const end = x(Math.min(it.to ?? t1, head));
        if (it.ghost) {
          // A fill token: an outline, because it holds a right to save, not a card.
          const w = Math.max(end - x(it.from), 2);
          under += `<rect x="${x(it.from).toFixed(1)}" y="${y - 7}" width="${w.toFixed(1)}" height="14" rx="7" fill="none" stroke="var(${it.colour})" stroke-width="1.6" stroke-dasharray="4 4"/>`;
        } else {
          under += bar(x(it.from), Math.max(end, x(it.from) + 3), y, it.colour, 12, it.opacity ?? 1);
        }
        if (it.open && (it.to ?? t1) >= t1 && head >= t1) under += path(`M${X1 - 2} ${y - 9}L${X1 + 8} ${y}L${X1 - 2} ${y + 9}`, { colour: it.colour, width: 1.6 });
        const lab = small ? (it.phone ?? it.label) : it.label;
        if (lab) {
          const ly = small ? y + 26 : y - 24;
          over += chip(inside(x(it.from) + (small ? (it.phoneDx ?? it.dx ?? 0) : (it.dx ?? 0)), lab, 'start'), ly, lab, it.labelColour ?? it.colour, { size: cs, anchor: 'start' });
        }
      } else if (it.kind === 'link') {
        if (!shown(it.at)) continue;
        const ya = laneY[it.from], yb = laneY[it.to];
        const dir = yb > ya ? 1 : -1;
        const xa = x(it.at), xb = x(it.toAt ?? it.at);
        const a = ya + dir * 14, b = yb - dir * 8;
        under += it.toAt === undefined
          ? path(`M${xa} ${a}V${b}`, { colour: it.colour, width: 1.6, dash: it.dash ?? '' })
          : path(`M${xa} ${a}Q${xa} ${b} ${xb} ${b}`, { colour: it.colour, width: 1.6, dash: it.dash ?? '' });
        under += pulse(now, clock(it.toAt ?? it.at), xb, yb, it.colour, 7);
      } else if (it.kind === 'chip') {
        if (!shown(it.at)) continue;
        const y = laneY[it.lane];
        const dx = small ? (it.phoneDx ?? it.dx ?? 0) : (it.dx ?? 0);
        const label = small ? (it.phone ?? it.label) : it.label;
        if (!label) continue;
        const cy = it.place === 'above' ? (small ? y + 30 : y - 29) : y;
        over += chip(inside(x(it.at) + dx, label, it.anchor ?? 'middle'), cy, label, it.colour, { size: cs, anchor: 'start' });
        over += pulse(now, clock(it.at), x(it.at), y, it.colour, 8);
      }
    }
    // The playhead, while the schedule is still being revealed.
    if (r > 0 && r < 1) under += path(`M${x(head)} ${top - 30}V${last + 16}`, { colour: '--muted', width: 1, opacity: 0.45 });
    let y = last + 34;
    if (spec.ticks) {
      under += path(`M${X0} ${y}H${X1}`, { colour: '--muted', width: 1.2 });
      for (const v of spec.ticks) {
        under += path(`M${x(v)} ${y}V${y + 6}`, { colour: '--muted', width: 1.2 });
        // The last label is kept inside the drawing rather than centred past its edge.
        under += text(Math.min(x(v), W - 28), y + 26, spec.tick ? spec.tick(v) : String(v), { size: small ? 16 : 15, colour: '--muted' });
      }
      y += 44;
    } else {
      // On a phone, labels hang below the last lane, so the arrow goes lower.
      if (small) y += 26;
      under += text(X1, y, 'time →', { size: 15, colour: '--muted', anchor: 'end' });
      y += 14;
    }
    if (r >= 1) over += text(W / 2, y + 30, spec.outcome[small ? 1 : 0], { size: small ? 19 : 21, weight: 600 });
    return svg(under + over, small, W, y + 48);
  };
}

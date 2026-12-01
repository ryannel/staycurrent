// Ink-and-tokens helpers for the introduction's figures (docs/figure-style.md).
// Role icons come from relational-motion/drawing.mjs; these helpers add flat discs,
// value chips, bars, axes and travelling chips. Clocks choreograph an explanation;
// none is a service benchmark.
import { app as appIcon, server as serverIcon, database as databaseIcon } from '../../relational-motion/drawing.mjs';

export const clamp = x => Math.max(0, Math.min(1, x));
export const phase = (t, a, b) => clamp((t - a) / (b - a));
export const ease = p => p * p * (3 - 2 * p);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r1 = n => Math.round(n * 10) / 10;

// Labels carry a halo in the page colour so no path can cross their letters.
export function text(x, y, value, { size = 21, weight = 400, colour = '--ink', anchor = 'middle', opacity = 1 } = {}) {
  return `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${anchor}" fill="var(${colour})"${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''} style="font:${weight} ${size}px var(--font-sans);paint-order:stroke;stroke:var(--color-surface);stroke-width:5px;stroke-linejoin:round">${esc(value)}</text>`;
}

export function path(d, { colour = '--line', width = 1.8, dash = '', opacity = 1 } = {}) {
  return `<path d="${d}" fill="none" stroke="var(${colour})" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''}/>`;
}

// A gently curved path between two roles; bend moves the control point sideways.
export const mid = (a, b, bend = 0) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + bend];
export const curve = (a, b, bend = 0, opts) => path(`M${a[0]} ${a[1]}Q${mid(a, b, bend).join(' ')} ${b[0]} ${b[1]}`, opts);
const along = (a, c, b, p) => [(1 - p) ** 2 * a[0] + 2 * (1 - p) * p * c[0] + p * p * b[0], (1 - p) ** 2 * a[1] + 2 * (1 - p) * p * c[1] + p * p * b[1]];

// Tokens are flat discs: no highlight, gradient or shadow.
export const disc = (x, y, colour, r = 9, opacity = 1) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="var(${colour})"${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''}/>`;

// A value the reader should read rides on a chip.
export const chipWidth = (label, size = 19) => Math.round(String(label).length * size * 0.56 + 18);
export function chip(x, y, label, colour = '--ink', { anchor = 'middle', size = 19, opacity = 1, dash = '' } = {}) {
  const w = chipWidth(label, size), h = size + 11;
  const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return `<g${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''}><rect x="${r1(left)}" y="${r1(y - h / 2)}" width="${w}" height="${h}" rx="7" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`
    + `<text x="${r1(left + w / 2)}" y="${r1(y + size * 0.36)}" text-anchor="middle" fill="var(--ink)" style="font:600 ${size}px var(--font-sans)">${esc(label)}</text></g>`;
}

// A chip travelling along a gentle curve between start and end (in the scene's clock).
export function travel(now, start, end, from, to, label, colour, { bend = 0, size = 17 } = {}) {
  if (now < start || now >= end) return '';
  const [x, y] = along(from, mid(from, to, bend), to, ease(phase(now, start, end)));
  return chip(x, y, label, colour, { size });
}
// A flat disc travelling the same way, for anonymous tokens.
export function travelDisc(now, start, end, from, to, colour, { bend = 0, r = 9 } = {}) {
  if (now < start || now >= end) return '';
  const [x, y] = along(from, mid(from, to, bend), to, ease(phase(now, start, end)));
  return disc(x, y, colour, r);
}

export function bar(x1, x2, y, colour, h = 12, opacity = 1) {
  if (x2 - x1 < 0.5) return '';
  return `<rect x="${r1(x1)}" y="${r1(y - h / 2)}" width="${r1(x2 - x1)}" height="${h}" rx="${Math.min(h / 2, (x2 - x1) / 2)}" fill="var(${colour})"${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''}/>`;
}

// The only flourish: a short arrival pulse. start and span are in the scene's clock.
export function pulse(now, start, x, y, colour = '--cache', r = 12, span = 0.6) {
  const p = phase(now, start, start + span);
  return p > 0 && p < 1 ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r + 14 * p)}" fill="none" stroke="var(${colour})" stroke-width="1.6" opacity="${r1(1 - p)}"/>` : '';
}

export const svg = (body, small, width, height) => `<svg class="bounce-${small ? 'portrait' : 'landscape'}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${body}</svg>`;

export function axis(x0, x1, y, ticks, toX, label = v => v, { size = 18 } = {}) {
  let s = path(`M${x0} ${y}H${x1}`, { colour: '--muted', width: 1.2 });
  for (const v of ticks) {
    const x = toX(v);
    s += path(`M${r1(x)} ${y}V${y + 6}`, { colour: '--muted', width: 1.2 });
    s += text(x, y + 28, label(v), { size, colour: '--muted' });
  }
  return s;
}

// The house role icons, labelled in ink.
export const app = (x, y, label = 'App') => appIcon(x, y, label);
export const server = (x, y, label = 'Server') => serverIcon(x, y, label);
export const database = (x, y, label = 'Database', value = '', active = false) => databaseIcon(x, y, label, value, active ? '--db' : '--color-text-secondary');
// The cache is a ring; teal once it holds a copy that matches the database, coral
// (the stale colour in the price-change figure's key) while that copy no longer does.
export function cache(x, y, { label = 'Cache', r = 37, filled = false, stale = false, labelBelow = true } = {}) {
  const ring = filled ? (stale ? '--miss' : '--cache') : '--muted';
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--color-surface)" stroke="var(${ring})" stroke-width="1.8"${filled ? '' : ' stroke-dasharray="3 5"'}/>`
    + (label ? text(x, labelBelow ? y + r + 30 : y - r - 14, label) : '');
}
// The load balancer: a circle with one input fanning to two outputs.
export function balancer(x, y, label = 'Load balancer') {
  return `<circle cx="${x}" cy="${y}" r="25" fill="var(--color-surface)" stroke="var(--color-text-secondary)" stroke-width="1.6"/>`
    + path(`M${x - 13} ${y}H${x - 3}M${x - 3} ${y}L${x + 11} ${y - 10}M${x - 3} ${y}L${x + 11} ${y + 10}`, { colour: '--color-text-secondary', width: 1.6 })
    + text(x, y + 52, label, { size: 19 });
}

// A scene renders both layouts; CSS shows the one drawn for the reader's width.
export function makeScene(def) {
  return {
    replayResetsVariant: false, visibilityThreshold: 0.35, ...def,
    render: (t, v) => def.draw(clamp(t), v ?? def.defaultVariant, false) + def.draw(clamp(t), v ?? def.defaultVariant, true),
  };
}

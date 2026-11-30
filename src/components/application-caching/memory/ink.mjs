// Ink-and-tokens helpers for the Cache memory and eviction figures (docs/figure-style.md).
// Role icons come from relational-motion/drawing.mjs; these add flat discs, value chips,
// bars, axes and the two-layout scene wrapper.
export const clamp = x => Math.max(0, Math.min(1, x));
export const phase = (t, a, b) => clamp((t - a) / (b - a));
export const ease = p => p * p * (3 - 2 * p);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r1 = n => Math.round(n * 10) / 10;
export const fmt = n => Math.round(n).toLocaleString('en-GB');

// Labels carry a halo in the page colour so no path can cross their letters.
export function text(x, y, value, { size = 21, weight = 400, colour = '--ink', anchor = 'middle', opacity = 1 } = {}) {
  return `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${anchor}" fill="var(${colour})"${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''} style="font:${weight} ${size}px var(--font-sans);paint-order:stroke;stroke:var(--color-surface);stroke-width:5px;stroke-linejoin:round">${esc(value)}</text>`;
}

export function path(d, { colour = '--line', width = 1.8, dash = '', opacity = 1 } = {}) {
  return `<path d="${d}" fill="none" stroke="var(${colour})" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''}/>`;
}

// Tokens are flat discs: no highlight, gradient or shadow.
export const disc = (x, y, colour, r = 9, opacity = 1) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="var(${colour})"${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''}/>`;
export const ringDot = (x, y, colour, r = 9, dash = '') => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;

// A value the reader should read rides on a chip.
export const chipWidth = (label, size = 19) => Math.round(String(label).length * size * 0.56 + 18);
export function chip(x, y, label, colour = '--ink', { anchor = 'middle', size = 19, opacity = 1, fill = '--color-surface' } = {}) {
  const w = chipWidth(label, size), h = size + 11;
  const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return `<g${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''}><rect x="${r1(left)}" y="${r1(y - h / 2)}" width="${w}" height="${h}" rx="7" fill="var(${fill})" stroke="var(${colour})" stroke-width="1.8"/>`
    + `<text x="${r1(left + w / 2)}" y="${r1(y + size * 0.36)}" text-anchor="middle" fill="var(--ink)" style="font:600 ${size}px var(--font-sans)">${esc(label)}</text></g>`;
}

// A flat block in the data register: filled, outlined or dashed.
export function block(x, y, w, h, colour, { fill = true, dash = '', opacity = 1, rx = 4 } = {}) {
  if (w < 0.5) return '';
  return `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${rx}" fill="${fill ? `var(${colour})` : 'var(--color-surface)'}" stroke="var(${colour})" stroke-width="1.6"${dash ? ` stroke-dasharray="${dash}"` : ''}${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''}/>`;
}

// The only flourish: a short arrival pulse.
export function pulse(t, start, x, y, colour = '--cache', r = 12, span = 0.05) {
  const p = phase(t, start, start + span);
  return p > 0 && p < 1 ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r + 14 * p)}" fill="none" stroke="var(${colour})" stroke-width="1.6" opacity="${r1(1 - p)}"/>` : '';
}

export const svg = (body, small, width, height) => `<svg class="mem-${small ? 'portrait' : 'landscape'}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${body}</svg>`;

export function axis(x0, x1, y, ticks, toX, label = v => v, { size = 18 } = {}) {
  let s = path(`M${x0} ${y}H${x1}`, { colour: '--muted', width: 1.2 });
  for (const v of ticks) {
    const x = toX(v);
    s += path(`M${r1(x)} ${y}V${y + 6}`, { colour: '--muted', width: 1.2 });
    s += text(x, y + 28, label(v), { size, colour: '--muted' });
  }
  return s;
}

// A scene renders both layouts; CSS shows the one drawn for the reader's width.
export function makeScene(def) {
  return { replayResetsVariant: false, visibilityThreshold: 0.35, ...def, render: (t, v) => def.draw(clamp(t), v ?? def.defaultVariant ?? 'story', false) + def.draw(clamp(t), v ?? def.defaultVariant ?? 'story', true) };
}

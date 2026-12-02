// Small helpers shared by the Cache keys figures, on top of the introduction's ink.
import { chip, chipWidth, text } from '../bounce/ink.mjs';

// Lay out a key as separate part chips joined by colons, centred on cx (or starting
// at x0 when anchor is 'start'). Returns the centre of each part, so parts can travel
// into place, and a draw(shown) function that draws the first `shown` parts.
export function keyRow(parts, cx, y, { size = 15, gap = 14, anchor = 'middle', colour = '--ink' } = {}) {
  const widths = parts.map(p => chipWidth(p, size));
  const total = widths.reduce((a, b) => a + b, 0) + gap * (parts.length - 1);
  let x = anchor === 'start' ? cx : cx - total / 2;
  const centres = widths.map(w => { const c = x + w / 2; x += w + gap; return c; });
  const draw = (shown = parts.length, colours = []) => {
    let s = '';
    for (let i = 0; i < Math.min(shown, parts.length); i++) {
      s += chip(centres[i], y, parts[i], colours[i] ?? colour, { size });
      if (i < parts.length - 1 && i < shown - 1) s += text(centres[i] + widths[i] / 2 + gap / 2, y + size * 0.36, ':', { size, weight: 600 });
    }
    return s;
  };
  return { centres, widths, total, draw };
}

// A cache entry as two cells: the key ends just left of x and the value starts just
// right of it, so a key and its value never read as one phrase.
export function entry(x, y, key, value, colour, { size = 15, valueColour = colour, opacity = 1 } = {}) {
  const s = chip(x - 6, y, key, '--ink', { anchor: 'end', size }) + chip(x + 6, y, value, valueColour, { anchor: 'start', size });
  return opacity < 1 ? `<g opacity="${Math.round(opacity * 10) / 10}">${s}</g>` : s;
}
// The column headings over a list of entries.
export const entryHead = (x, y, size = 16) => text(x - 6, y, 'key', { size, colour: '--muted', anchor: 'end' }) + text(x + 6, y, 'value', { size, colour: '--muted', anchor: 'start' });
// The centre of an entry's key chip and value chip, for tokens that travel to them.
export const entryKeyAt = (x, y, key, size = 15) => [x - 6 - chipWidth(key, size) / 2, y];
export const entryValueAt = (x, y, value, size = 15) => [x + 6 + chipWidth(value, size) / 2, y];

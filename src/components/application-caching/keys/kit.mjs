// Small helpers shared by the Cache keys figures, on top of the introduction's ink.
import { chip, chipWidth, text, phase } from '../bounce/ink.mjs';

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

// Opacity that fades from 1 to `to` between a and b on the scene's clock.
export const fade = (now, a, b, to = 0.35) => 1 - (1 - to) * phase(now, a, b);

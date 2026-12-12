// Figure 3: key on the value the build used. Six Accept-Language headers. Keyed on
// the raw header they make six keys and six builds of what are only two cards;
// resolved first to a locale Glaze supports, they make two keys and two builds.
// On a phone each header has two lines: the header, then the key part it makes and,
// once resolved, how it matched.
import { chip, chipWidth, curve, disc, makeScene, phase, pulse, svg, text } from '../bounce/ink.mjs';

const D = 9;
const HEADERS = [
  ['en-GB,en;q=0.9', 'en-GB', 'exact match'], ['en-US,en;q=0.8', 'en-GB', 'language match'], ['en', 'en-GB', 'language match'],
  ['fr-FR,fr;q=0.9,en;q=0.8', 'fr-FR', 'exact match'], ['fr-CA', 'fr-FR', 'language match'], ['de-DE,fr;q=0.7', 'fr-FR', 'second choice, fr'],
];
const ID = { 'en-GB': '--c1', 'fr-FR': '--c0' };
const at = i => 0.6 + i * 0.75;

function drawWide(now, raw) {
  const W = 760, size = 16, HX = 24, RX = 736;
  const rowY = i => 60 + i * 52;
  let s = text(HX, 26, 'Accept-Language header', { size: 18, weight: 600, anchor: 'start', colour: '--muted' });
  s += text(RX, 26, raw ? 'Key part' : 'Locale used', { size: 18, weight: 600, anchor: 'end', colour: '--muted' });
  const slot = loc => (loc === 'en-GB' ? rowY(1) : rowY(4));
  HEADERS.forEach(([h, loc], i) => {
    const y = rowY(i), w = chipWidth(h, size), p = phase(now, at(i), at(i) + 0.6);
    s += chip(HX, y, h, '--muted', { anchor: 'start', size });
    if (raw) {
      const kw = chipWidth(`…:${h}`, size);
      if (p > 0) {
        s += curve([HX + w + 6, y], [RX - kw - 6, y], 0, { opacity: p });
        if (p >= 1) s += chip(RX, y, `…:${h}`, '--miss', { anchor: 'end', size }) + pulse(now, at(i) + 0.6, RX - kw / 2, y, '--miss', kw / 2.2, 0.5);
      }
    } else {
      const target = [RX - chipWidth(`…:${loc}`, size) - 6, slot(loc)];
      if (p > 0) s += curve([HX + w + 22, y], target, 0, { colour: ID[loc], opacity: Math.max(0.15, p) });
      if (p >= 1) s += disc(HX + w + 14, y, ID[loc], 5);
    }
  });
  if (!raw) {
    for (const loc of ['en-GB', 'fr-FR']) {
      const first = HEADERS.findIndex(h => h[1] === loc);
      if (now >= at(first) + 0.6) s += chip(RX, slot(loc), `…:${loc}`, ID[loc], { anchor: 'end', size }) + pulse(now, at(first) + 0.6, RX - 40, slot(loc), ID[loc], 30, 0.5);
    }
  }
  const ty = rowY(5) + 64;
  if (now >= at(5) + 1) s += text(W / 2, ty, raw ? '6 keys · 6 builds of only 2 different cards' : '2 keys · 2 builds, one per card', { size: 21, weight: 600, colour: raw ? '--miss' : '--cache' });
  return svg(s, false, W, ty + 24);
}

function drawPhone(now, raw) {
  const W = 440, size = 17, HX = 16, RX = 424;
  const rowY = i => 58 + i * 82;
  let s = text(HX, 24, 'Header', { size: 17, weight: 600, anchor: 'start', colour: '--muted' });
  s += text(RX, 24, raw ? 'Key part it makes' : 'Locale used', { size: 17, weight: 600, anchor: 'end', colour: '--muted' });
  HEADERS.forEach(([h, loc, how], i) => {
    const y = rowY(i), y2 = y + 36, p = phase(now, at(i), at(i) + 0.6);
    s += chip(HX, y, h, '--muted', { anchor: 'start', size });
    const part = raw ? `…:${h}` : `…:${loc}`;
    const colour = raw ? '--miss' : ID[loc];
    const kw = chipWidth(part, size);
    const hx = HX + chipWidth(h, size) + 6, kx = RX - kw - 8;
    // A key that starts under its header joins it by a short drop instead.
    if (p > 0) s += kx > hx + 20 ? curve([hx, y], [kx, y2], -8, { colour: raw ? '--line' : colour, opacity: Math.max(0.15, p) })
      : curve([(hx + kx) / 2 + 8, y + 15], [(hx + kx) / 2 + 8, y2 - 15], 0, { colour: raw ? '--line' : colour, opacity: Math.max(0.15, p) });
    if (p >= 1) {
      s += chip(RX, y2, part, colour, { anchor: 'end', size }) + pulse(now, at(i) + 0.6, RX - kw / 2, y2, colour, kw / 2.4, 0.5);
      if (!raw) s += text(HX + 28, y2 + 6, how, { size: 15, colour: '--muted', anchor: 'start' });
    }
  });
  const ty = rowY(5) + 98;
  if (now >= at(5) + 1) s += text(W / 2, ty, raw ? '6 keys · 6 builds of 2 cards' : '2 keys · 2 builds, one per card', { size: 19, weight: 600, colour: raw ? '--miss' : '--cache' });
  return svg(s, true, W, ty + 22);
}

const draw = (t, variant, small) => (small ? drawPhone : drawWide)(t * D, variant === 'raw');

const alts = {
  raw: 'Six Accept-Language headers: en-GB,en;q=0.9; en-US,en;q=0.8; en; fr-FR,fr;q=0.9,en;q=0.8; fr-CA; and de-DE,fr;q=0.7. With the raw header in the key, each makes its own key, so the card is built six times, although Glaze writes only two different cards.',
  resolved: 'The same six headers, resolved first to a locale Glaze supports. en-GB matches exactly; en-US and plain en match British English by language; fr-FR matches exactly; fr-CA matches French by language; the German reader’s first choice, de-DE, is not supported, so the second choice, fr, gives fr-FR. Only the two locales reach the key, so there are two keys and two builds.',
};

export const locale = makeScene({
  title: 'Key on the locale used',
  duration: D * 1000,
  defaultVariant: 'raw',
  actions: [{ value: 'raw', label: 'Key on the header' }, { value: 'resolved', label: 'Key on the locale used' }],
  draw,
  alt: alts.raw,
  altFor: v => alts[v] ?? alts.raw,
  textAlternative: `${alts.raw} ${alts.resolved}`,
  caption: 'Six Accept-Language headers for the two cards Glaze writes. Keyed on the raw header they make six keys; settled first to the locale the build will use, they make two.',
});

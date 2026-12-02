// Figure 3: key on the value the build used. Six Accept-Language headers. Keyed on
// the raw header they make six keys and six builds of what are only two cards;
// resolved first to a locale north supports, they make two keys and two builds.
import { chip, chipWidth, curve, disc, makeScene, phase, pulse, svg, text } from '../bounce/ink.mjs';

const D = 9;
const HEADERS = [
  ['en-GB,en;q=0.9', 'en-GB'], ['en-US,en;q=0.8', 'en-GB'], ['en', 'en-GB'],
  ['fr-FR,fr;q=0.9,en;q=0.8', 'fr-FR'], ['fr-CA', 'fr-FR'], ['de-DE,fr;q=0.7', 'fr-FR'],
];
const ID = { 'en-GB': '--c1', 'fr-FR': '--c0' };

function draw(t, variant, small) {
  const raw = variant === 'raw';
  const now = t * D;
  const W = small ? 440 : 760, size = small ? 14 : 16;
  const HX = small ? 16 : 24;
  const rowY = i => (small ? 58 : 60) + i * (small ? 50 : 52);
  const RX = small ? 424 : 736; // right edge for keys
  let s = text(HX, small ? 24 : 26, 'Accept-Language header', { size: small ? 16 : 18, weight: 600, anchor: 'start', colour: '--muted' });
  s += text(RX, small ? 24 : 26, raw ? 'Key part' : 'Locale used', { size: small ? 16 : 18, weight: 600, anchor: 'end', colour: '--muted' });
  const at = i => 0.6 + i * 0.75;
  const slot = loc => (loc === 'en-GB' ? rowY(1) : rowY(4));
  let builds = 0;
  HEADERS.forEach(([h, loc], i) => {
    const y = rowY(i), w = chipWidth(h, size), p = phase(now, at(i), at(i) + 0.6);
    s += chip(HX, y, h, '--muted', { anchor: 'start', size });
    if (raw) {
      // The raw header becomes its own key: its own copy, its own build.
      const kw = chipWidth(`…:${h}`, size);
      if (p > 0) {
        s += curve([HX + w + 6, y], [RX - kw - 6, y], 0, { opacity: p });
        if (p >= 1) { s += chip(RX, y, `…:${h}`, '--miss', { anchor: 'end', size }); builds++; s += pulse(now, at(i) + 0.6, RX - kw / 2, y, '--miss', kw / 2.2, 0.5); }
      }
    } else {
      const target = [RX - chipWidth(`…:${loc}`, size) - 6, slot(loc)];
      if (p > 0) s += curve([HX + w + 6, y], target, 0, { colour: ID[loc], opacity: Math.max(0.15, p * 0.8) });
      if (p >= 1) s += disc(HX + w + 14, y, ID[loc], 5);
    }
  });
  if (!raw) {
    for (const loc of ['en-GB', 'fr-FR']) {
      const first = HEADERS.findIndex(h => h[1] === loc);
      if (now >= at(first) + 0.6) {
        s += chip(RX, slot(loc), `…:${loc}`, ID[loc], { anchor: 'end', size });
        builds++;
        s += pulse(now, at(first) + 0.6, RX - 40, slot(loc), ID[loc], 30, 0.5);
      }
    }
  }
  const ty = rowY(5) + (small ? 62 : 64);
  if (now >= at(5) + 1) {
    s += text(W / 2, ty, raw ? '6 keys · 6 builds of only 2 different cards' : '2 keys · 2 builds, one per card', { size: small ? 18 : 21, weight: 600, colour: raw ? '--miss' : '--cache' });
  }
  return svg(s, small, W, ty + 24);
}

const alts = {
  raw: 'Six Accept-Language headers: en-GB,en;q=0.9; en-US,en;q=0.8; en; fr-FR,fr;q=0.9,en;q=0.8; fr-CA; and de-DE,fr;q=0.7. With the raw header in the key, each makes its own key, so the card is built six times, although north writes only two different cards.',
  resolved: 'The same six headers, resolved first to a locale north supports. en-GB matches exactly; en-US and plain en match British English by language; fr-FR matches exactly; fr-CA matches French by language; the German reader’s first choice, de-DE, is not supported, so the second choice, fr, gives fr-FR. Only the two locales reach the key, so there are two keys and two builds.',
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
  caption: 'Six ways of asking for two cards. Resolved to the locale the build will use, they make one key per card.',
});

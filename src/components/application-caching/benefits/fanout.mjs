// Figure 7. A page that needs many cards: lookups go out together, hits arrive at once,
// misses wait for a build, and the page is ready when its slowest card is.
import { bar, ease, makeScene, path, phase, svg, text } from '../bounce/ink.mjs';
import { LOOKUP, BUILD } from './model.mjs';

const D = 9;
// Which cards miss: fixed patterns at about each page's expected count of misses.
const variants = {
  one: { label: 'One card', cards: 1, misses: [], note: '91% of product pages: one hit, 0.4 ms', ratio: '91%' },
  popular: { label: '24 typical cards', cards: 24, misses: [7, 18], note: 'All 24 hit on only about one page in nine', ratio: '91%' },
  byname: { label: '24 cards by name', cards: 24, misses: [1, 3, 6, 10, 13, 14, 17, 20, 22], note: 'Almost every page waits for builds', ratio: '63%' },
};
const MISS = LOOKUP + BUILD + LOOKUP;

function draw(t, variant, small) {
  const now = t * D;
  const v = variants[variant] ?? variants.popular;
  const W = small ? 440 : 760;
  const cols = v.cards === 1 ? 1 : small ? 6 : 8;
  const cw = small ? 58 : 64, ch = small ? 44 : 46, gap = small ? 9 : 12;
  const gx = small ? 24 : 40, gy = 70;
  // The page's clock: 0 to 22 ms over 5 seconds.
  const ms = Math.min(22, Math.max(0, (now - 0.8) / 5 * 22));
  let s = text(small ? 24 : 40, 36, v.cards === 1 ? `A page of one card, hitting ${v.ratio} of the time` : `A page of ${v.cards} cards, each hitting ${v.ratio} of the time`, { size: small ? 16 : 18, weight: 600, anchor: 'start' });
  const misses = new Set(v.misses);
  for (let i = 0; i < v.cards; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    const x = gx + c * (cw + gap), y = gy + r * (ch + gap);
    const miss = misses.has(i);
    const ready = ms >= (miss ? MISS : LOOKUP);
    const colour = ms < LOOKUP ? '--line' : miss ? '--miss' : '--cache'; // a missed card keeps its coral outline once built, so the settled frame shows which waited
    s += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="6" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"${ms < LOOKUP ? ' stroke-dasharray="3 4"' : ''}/>`;
    if (ready) s += `<rect x="${x + 8}" y="${y + 10}" width="${cw - 16}" height="7" rx="3" fill="var(--cache)" opacity="0.6"/><rect x="${x + 8}" y="${y + 24}" width="${(cw - 16) * 0.6}" height="7" rx="3" fill="var(--cache)" opacity="0.35"/>`;
    else if (miss && ms >= LOOKUP) s += bar(x + 8, x + 8 + (cw - 16) * Math.min(1, (ms - LOOKUP) / BUILD), y + ch / 2, '--miss', 6, 0.8);
  }
  const rows = Math.ceil(v.cards / cols);
  const ty = gy + rows * (ch + gap) + (small ? 44 : 46);
  // The page's timeline.
  const X0 = small ? 24 : 40, X1 = small ? 380 : 560;
  const x = m => X0 + (X1 - X0) * m / 22;
  s += path(`M${X0} ${ty}H${X1}`, { colour: '--muted', width: 1.2 });
  for (const m of [0, 10, 20]) s += path(`M${x(m)} ${ty}V${ty + 6}`, { colour: '--muted', width: 1.2 }) + text(x(m), ty + 26, m ? `${m} ms` : '0', { size: 15, colour: '--muted', anchor: m === 0 ? 'start' : 'middle' });
  const pageReady = misses.size ? MISS : LOOKUP;
  s += bar(X0, Math.max(X0 + 3, x(Math.min(ms, pageReady))), ty - 16, ms >= pageReady ? '--cache' : '--muted', 10);
  if (ms > 0 && ms < 22) s += path(`M${x(ms)} ${gy - 10}V${ty}`, { colour: '--muted', width: 1, dash: '3 4', opacity: 0.6 });
  if (ms >= pageReady) s += text(small ? x(pageReady) - 4 : x(pageReady) + 12, small ? ty - 30 : ty - 10, `page ready at ${pageReady.toFixed(1)} ms`, { size: 16, weight: 600, anchor: small && pageReady > 10 ? 'end' : 'start' });
  const oy = ty + (small ? 70 : 68);
  const p = ease(phase(now, 6.6, 7.2));
  if (p > 0) {
    s += text(small ? 24 : 40, oy, v.note, { size: small ? 17 : 19, weight: 600, anchor: 'start', opacity: p });
    if (misses.size) s += text(small ? 24 : 40, oy + 28, `${misses.size} ${misses.size === 1 ? 'miss' : 'misses'} here; one is enough to make the page wait`, { size: 15, colour: '--muted', anchor: 'start', opacity: p });
  }
  return svg(s, small, W, oy + (misses.size ? 44 : 16));
}

const alts = {
  one: 'A product page needs one card. Ninety-one times in a hundred it hits and the page has its card at 0.4 ms.',
  popular: 'A page of 24 typical cards, picked as traffic picks them. All lookups go out together; 22 hit at 0.4 ms and 2 miss, so the page waits for their builds and is ready at 20.8 ms. All 24 hit together on only about one page in nine.',
  byname: 'A page of 24 cards sorted by name, so quiet products appear as often as popular ones, each hitting 63% of the time. Nine miss, and the page is ready at 20.8 ms. Almost every such page waits for builds.',
};

export const fanout = makeScene({
  title: 'A page of many cards',
  duration: D * 1000,
  defaultVariant: 'popular',
  actions: Object.entries(variants).map(([value, v]) => ({ value, label: v.label })),
  draw,
  alt: 'A page waits for its slowest card.',
  altFor: v => alts[v] ?? alts.popular,
  textAlternative: `${alts.one} ${alts.popular} ${alts.byname} The misses are built in parallel, so the page waits for one build however many cards miss.`,
  caption: 'The page asks for all its cards at once and is ready when the slowest arrives. With 24 cards, most pages wait for at least one build.',
});

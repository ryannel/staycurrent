// Figure 8. A hundred requests sorted by where they are answered, in three placements.
// Shares come from the replay in model.mjs (rounded to whole requests in a hundred). The
// shared cache's own hit ratio is the replay's (82.2% with the local layer in front), not
// the ratio of the rounded counts, so it agrees with the article.
import { cache, database, disc, ease, makeScene, path, phase, server, svg, text } from '../bounce/ink.mjs';

const D = 10;
const variants = {
  local: { label: 'Local only', counts: [58, 0, 42], builds: 'about 1,030', network: 'No lookups cross the network', note: ['Each server fills, and loses, each card for itself'] },
  shared: { label: 'Shared only', counts: [0, 91, 9], sharedHit: 91, builds: 'about 230', network: '2,450 network lookups a second', note: ['One copy answers every server'] },
  layered: { label: 'Local in front of shared', counts: [48, 43, 9], sharedHit: 82, builds: 'about 230', network: '1,270 network lookups a second', note: ['Half the hits move into memory;', 'the database is unchanged'] },
};
const stageNames = [['Server’s memory', 'Memory'], ['Shared cache', 'Shared'], ['Database', 'Database']];

function draw(t, variant, small) {
  const now = t * D;
  const v = variants[variant] ?? variants.layered;
  const W = small ? 440 : 760;
  const SX = small ? [96, 226, 356] : [220, 420, 620], SY = small ? 96 : 100;
  const X0 = small ? 20 : 50;
  const present = [v.counts[0] > 0 || variant === 'layered', v.counts[1] > 0 || variant === 'layered', true];
  let s = '';
  // Stages.
  s += path(`M${X0} ${SY}H${SX[2]}`, { colour: '--line', width: 1.2 });
  // On a phone the first icon sits close to the start of the line, so the label goes higher.
  s += text(X0, SY - (small ? 50 : 26), '100 requests', { size: 16, colour: '--muted', anchor: 'start' });
  SX.forEach((x, i) => {
    const on = present[i];
    if (i === 0) s += on ? server(x, SY, '') : `<circle cx="${x}" cy="${SY}" r="22" fill="var(--color-surface)" stroke="var(--line)" stroke-width="1.4" stroke-dasharray="3 5"/>`;
    if (i === 1) s += on ? cache(x, SY, { r: small ? 26 : 30, filled: true, label: '' }) : `<circle cx="${x}" cy="${SY}" r="22" fill="var(--color-surface)" stroke="var(--line)" stroke-width="1.4" stroke-dasharray="3 5"/>`;
    if (i === 2) s += database(x, SY, '');
    s += text(x, SY + (small ? 56 : 60), stageNames[i][small ? 1 : 0], { size: small ? 16 : 18, weight: 600, colour: on ? '--ink' : '--muted' });
    if (!on) s += text(x, SY + (small ? 78 : 82), 'not used', { size: 14, colour: '--muted' });
  });
  // Dots: request k stops at the first stage that answers it.
  const stopOf = k => (k < v.counts[0] ? 0 : k < v.counts[0] + v.counts[1] ? 1 : 2);
  const seen = [0, 0, 0];
  const cols = small ? 8 : 10, gap = small ? 9.5 : 12, r = small ? 3.6 : 4.4;
  const gridTop = SY + (small ? 96 : 104);
  for (let k = 0; k < 100; k++) {
    const stop = stopOf(k);
    const idx = seen[stop]++;
    const start = 0.4 + ((k * 61) % 100) * 0.05; // a mixed order of arrival
    const legs = stop + 1, legT = 0.45;
    const a = now - start;
    if (a < 0) continue;
    const colour = stop === 2 ? '--db' : '--cache';
    const gx = SX[stop] - (cols - 1) * gap / 2 + (idx % cols) * gap, gy = gridTop + Math.floor(idx / cols) * gap;
    if (a < legs * legT) {
      const x = X0 + (SX[stop] - X0) * ease(Math.min(1, a / (legs * legT)));
      s += disc(x, SY, '--muted', r + 0.6);
    } else {
      // Answered: the dot leaves the line and appears in its stage's tally below the labels.
      const p = ease(phase(a, legs * legT, legs * legT + 0.35));
      s += disc(gx, gy, colour, r * (0.4 + 0.6 * p), p);
    }
  }
  // Counts under each grid, once the stream is through.
  const done = now >= 6.4;
  const cy = gridTop + Math.ceil(Math.max(...v.counts) / cols) * gap + (small ? 18 : 22);
  if (done) {
    SX.forEach((x, i) => {
      if (!present[i]) return;
      const reached = 100 - v.counts.slice(0, i).reduce((a, b) => a + b, 0);
      const answered = v.counts[i];
      s += text(x, cy, i === 2 ? `${answered} built` : `${answered} answered`, { size: small ? 16 : 18, weight: 600 });
      if (i === 1) s += text(x, cy + 24, `${v.sharedHit}% of the ${reached} it sees`, { size: small ? 14 : 15, colour: '--muted' });
    });
  }
  const oy = cy + (small ? 64 : 62);
  if (now >= 7.2) {
    const network = small ? v.network : v.network.replace(/^No/, 'no');
    s += text(small ? 20 : X0, oy, small ? `${v.builds} builds a second` : `${v.builds} builds a second · ${network}`, { size: small ? 17 : 19, weight: 600, anchor: 'start' });
    s += text(small ? 20 : X0, oy + 28, small ? network : v.note.join(' '), { size: 15, colour: '--muted', anchor: 'start' });
    if (small) v.note.forEach((line, j) => { s += text(20, oy + 52 + j * 22, line, { size: 15, colour: '--muted', anchor: 'start' }); });
  }
  return svg(s, small, W, oy + (small ? 84 : 40));
}

const alts = {
  local: 'Local caches only: of 100 requests, 58 are answered from the server’s own memory and 42 go to the database, about 1,030 builds a second.',
  shared: 'One shared cache: of 100 requests, 91 are answered by the shared cache and 9 go to the database, about 230 builds a second, with 2,450 lookups a second crossing the network.',
  layered: 'A local layer in front of the shared cache: 48 requests are answered from memory; the shared cache sees the other 52 and answers 82% of them, about 43; 9 go to the database, about 230 builds a second, with 1,270 network lookups a second.',
};

export const layers = makeScene({
  title: 'Where requests are answered',
  duration: D * 1000,
  defaultVariant: 'layered',
  actions: Object.entries(variants).map(([value, v]) => ({ value, label: v.label })),
  draw,
  alt: 'A hundred requests sorted by where each is answered.',
  altFor: v => alts[v] ?? alts.layered,
  textAlternative: `${alts.local} ${alts.shared} ${alts.layered} The shared cache’s own hit ratio falls from 91% to 82% when the local layer is in front, although the database receives the same 9 requests in 100.`,
  caption: 'Each request tries the server’s memory, then the shared cache, then the database, and stops where it is answered. Compare what reaches the database, not each layer’s own hit ratio.',
});

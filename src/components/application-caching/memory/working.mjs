// Figure 1: six requests alternating between the mug and the jug need two cached cards.
// The first six requests of the article's invented trace (model.mjs); fills complete in order.
import { database } from '../../relational-motion/drawing.mjs';
import { chip, disc, ease, makeScene, path, phase, pulse, ringDot, svg, text } from './ink.mjs';

const ids = ['mug', 'jug', 'mug', 'jug', 'mug', 'jug'];
const colour = { mug: '--c0', jug: '--c1' };
const names = { mug: 'Mug', jug: 'Jug' };
const start = i => 0.06 + i * 0.145;
const at = (a, c, b, p) => [(1 - p) ** 2 * a[0] + 2 * (1 - p) * p * c[0] + p * p * b[0], (1 - p) ** 2 * a[1] + 2 * (1 - p) * p * c[1] + p * p * b[1]];

function draw(t, _v, small) {
  const W = small ? 440 : 760, H = small ? 540 : 430;
  const rowY = 62, rowX = i => small ? 70 + i * 60 : 205 + i * 70;
  const D = small ? [105, 330] : [150, 280], C = small ? [325, 320] : [560, 270], R = small ? 70 : 74;
  const slot = id => [C[0] + (id === 'mug' ? -27 : 27), C[1] - 6];
  const ctrl = [(D[0] + C[0]) / 2, Math.min(D[1], C[1]) - (small ? 120 : 110)];
  let s = '', reads = 0, hits = 0;
  s += text(small ? 30 : 60, rowY + 7, small ? '' : 'Requests', { size: 19, colour: '--muted', anchor: 'start' });
  s += path(`M${D[0] + 40} ${D[1] - 30}Q${ctrl[0]} ${ctrl[1]} ${C[0] - R - 6} ${C[1] - 18}`);
  s += database(D[0], D[1], 'Database', '', '--muted');
  s += text(D[0], D[1] + (small ? 92 : 92), 'the whole catalogue', { size: 18, colour: '--muted' });
  s += `<circle cx="${C[0]}" cy="${C[1]}" r="${R}" fill="var(--color-surface)" stroke="var(--cache)" stroke-width="1.8"/>`;
  s += text(C[0], C[1] + R + 32, 'Cache', { size: 21 });
  const resident = new Set();
  ids.forEach((id, i) => {
    const a = start(i), x = rowX(i), seen = t >= a, hit = resident.has(id);
    s += seen ? disc(x, rowY, colour[id], 13) : ringDot(x, rowY, '--line', 13);
    s += text(x, rowY + 38, names[id], { size: 17, colour: seen ? '--ink' : '--muted' });
    s += pulse(t, a, x, rowY, colour[id], 14, 0.04);
    if (t >= a + 0.1) s += text(x, rowY + 64, hit ? 'hit' : 'miss', { size: 17, weight: 600, colour: hit ? '--cache' : '--miss' });
    if (!hit) {
      if (t >= a + 0.02 && t < a + 0.1) {
        const p = ease(phase(t, a + 0.02, a + 0.1));
        const [x2, y2] = at([D[0] + 40, D[1] - 30], ctrl, slot(id), p);
        s += disc(x2, y2, colour[id], 11);
      }
      if (t >= a + 0.1) { reads++; resident.add(id); }
    } else {
      s += pulse(t, a + 0.03, ...slot(id), colour[id], 14, 0.06);
      if (t >= a + 0.1) hits++;
    }
  });
  for (const id of ['mug', 'jug']) {
    const [x, y] = slot(id);
    s += resident.has(id) ? disc(x, y, colour[id], 13) + text(x, y + 38, names[id], { size: 17 }) : ringDot(x, y, '--line', 13, '3 4');
  }
  const done = t >= start(5) + 0.1;
  s += chip(W / 2, H - 28, `${reads} source ${reads === 1 ? 'read' : 'reads'} · ${hits} ${hits === 1 ? 'hit' : 'hits'}`, done ? '--cache' : '--line', { size: small ? 19 : 20 });
  return svg(s, small, W, H);
}

export const working = makeScene({
  title: 'Six requests need two cards',
  duration: 9000,
  draw,
  alt: 'Six requests alternate between the mug and the jug. The first request for each misses and is filled from the database; the other four hit the two cached copies. The database holds the whole catalogue, but only two cards enter the cache.',
  textAlternative: 'Requests arrive in the order mug, jug, mug, jug, mug, jug, starting with an empty cache. The first mug and the first jug miss; each is read from the database and a copy is kept. The next four requests hit. Six requests cost two source reads and produce four hits. The rest of the catalogue stays in the database and is never cached, because nothing asks for it.',
  caption: 'Six requests alternate between two cards. After one source read each, the cache serves the rest; the rest of the catalogue never needs a place.',
});

// Without a cache: three customers open the mug's page twice each. Every request goes
// to the database and comes back with the same £20 card, so six answers cost six reads.
import { app, chip, curve, database, makeScene, pulse, server, svg, text, travel } from './ink.mjs';

const D = 11;
const customers = ['--c0', '--c1', '--c2'];
// Request i comes from customer i % 3; each starts 1.2 s after the last.
const N = 6;
const at = i => 0.4 + i * 1.2;
const leg = { in: [0, 0.8], down: [0.8, 1.6], up: [1.9, 2.7], out: [2.7, 3.5] };

function draw(t, _v, small) {
  const now = t * D;
  const W = small ? 440 : 760, H = small ? 620 : 440;
  const A = small ? [[80, 70], [220, 70], [360, 70]] : [[90, 80], [90, 200], [90, 320]];
  const S = small ? [220, 270] : [340, 200];
  const DB = small ? [220, 450] : [610, 200];
  const down = small ? 34 : -34, up = small ? -34 : 34; // two curves: the question and the answer
  let s = '';
  A.forEach(a => { s += curve(a, S, 0); });
  s += curve(S, DB, down) + curve(DB, S, up);
  A.forEach((a, i) => { s += app(...a, `Customer ${i + 1}`); });
  s += server(...S, 'Server');
  let reads = 0, answered = 0;
  for (let i = 0; i < N; i++) {
    const a = now - at(i);
    if (a >= leg.down[1]) reads++;
    if (a >= leg.out[1]) answered++;
  }
  const busy = Array.from({ length: N }, (_, i) => now - at(i)).some(a => a >= leg.down[1] && a < leg.up[0] + 0.2);
  s += database(...DB, 'Database', '', busy);
  s += chip(DB[0], DB[1] + 4, 'mug £20', '--db', { size: 17 });
  for (let i = 0; i < N; i++) {
    const a = now - at(i), c = A[i % 3], colour = customers[i % 3];
    s += travel(a, ...leg.in, c, S, 'mug', colour);
    s += travel(a, ...leg.down, S, DB, 'mug', colour, { bend: down });
    s += pulse(a, leg.down[1], ...DB, '--db', 40);
    s += travel(a, ...leg.up, DB, S, '£20', colour, { bend: up });
    s += travel(a, ...leg.out, S, c, '£20', colour);
  }
  const ty = small ? DB[1] + 110 : H - 40;
  s += text(W / 2, ty, `${answered} ${answered === 1 ? 'card' : 'cards'} sent · ${reads} database ${reads === 1 ? 'read' : 'reads'}`, { size: small ? 20 : 22, weight: 600 });
  if (now >= at(N - 1) + leg.out[1] + 0.3) s += text(W / 2, ty + 30, 'the same £20 card every time', { size: 18, colour: '--muted' });
  return svg(s, small, W, H);
}

export const repeat = makeScene({
  title: 'The same answer, built again',
  duration: D * 1000,
  defaultVariant: 'story',
  draw,
  alt: 'Three customers each open the mug’s page twice. Every request goes from the server to the database, which returns the mug at £20, and the server sends back the same £20 card. The counters end at six cards sent and six database reads.',
  textAlternative: 'With no cache, each of six requests for the mug’s page travels from a customer to the server and on to the database. The database answers £20 each time, and the server builds and returns the same £20 card. Six cards cost six database reads, although every answer was identical.',
  caption: 'Without a cache, every request for the mug’s page goes to the database, and every answer is the same £20 card.',
});

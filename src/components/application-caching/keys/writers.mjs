// Figures for keys written by someone else: two writers, one store. In each story one
// writer saves an entry, then the other looks up its own key. With nothing to tell the
// writers apart, the lookup hits and returns the first writer's answer; with a part
// that names the writer, it misses and builds its own. The cache is the house ring,
// with its entries listed beside it as key and value cells.
//   shared:    staging and production, each with its own database, pointed at one
//              Redis, without and with a prefix.
//   framework: one Java program whose two methods cache into one named cache, with the
//              default key (the argument only) and with a key that names the method.
import { app, cache, chip, chipWidth, curve, database, makeScene, phase, pulse, server, svg, text, travel } from '../bounce/ink.mjs';
import { entry, entryHead, entryKeyAt, entryValueAt } from './kit.mjs';

const D = 10;
const stories = {
  env: {
    a: { label: 'Staging', dataLabel: 'Test data', data: '£1', key: 'card:…:mug', value: '£1' },
    b: { label: 'Production', dataLabel: 'Live data', data: '£20', key: 'card:…:mug', value: '£20' },
    ring: 'One Redis',
    outcome: ['Production shows staging’s £1 test price', 'nothing in the key says who wrote it', '--miss'],
  },
  prefix: {
    a: { label: 'Staging', dataLabel: 'Test data', data: '£1', key: 'staging:card:…:mug', value: '£1' },
    b: { label: 'Production', dataLabel: 'Live data', data: '£20', key: 'prod:card:…:mug', value: '£20' },
    ring: 'One Redis',
    outcome: ['Each environment reads only its own entries', 'the prefix names who wrote the entry', '--cache'],
  },
  spring: {
    a: { label: 'cardFor', call: 'cardFor("mug")', key: 'mug', value: 'Blue mug £20' },
    b: { label: 'reviewsFor', call: 'reviewsFor("mug")', key: 'mug', value: '3,112 reviews' },
    ring: 'Cache “products”',
    outcome: ['The reviews method is handed the card', 'the default key holds the argument, not the method', '--miss'],
  },
  named: {
    a: { label: 'cardFor', call: 'cardFor("mug")', key: 'card:mug', value: 'Blue mug £20' },
    b: { label: 'reviewsFor', call: 'reviewsFor("mug")', key: 'reviews:mug', value: '3,112 reviews' },
    ring: 'Cache “products”',
    outcome: ['Each method gets its own answer', 'the key names the method as well as the product', '--cache'],
  },
};

function layout(small, methods) {
  if (small) {
    return {
      W: 440, H: 720, size: 17,
      A: [190, 96], B: [190, 386], DA: [60, 96], DB: [60, 386], P: [62, 241],
      C: [356, 241], split: 250, headY: 548, rowY: i => 586 + i * 44,
      answer: P => [16, P[1] + (methods ? 40 : 96)],
    };
  }
  return {
    W: 760, H: 520, size: 15,
    A: [250, 100], B: [250, 340], DA: [80, 100], DB: [80, 340], P: [80, 220],
    C: [470, 150], split: 606, headY: 236, rowY: i => 274 + i * 44,
    answer: P => [methods ? 170 : 150, P[1] + (methods ? 40 : 96)],
  };
}

function draw(t, variant, small) {
  const v = stories[variant] ?? stories.env;
  const methods = 'call' in v.a;
  const now = t * D;
  const shared = v.a.key === v.b.key;
  const L = layout(small, methods);
  const { size, C } = L;
  const ringEdge = P => [C[0] - 37, C[1] + (P[1] < C[1] ? -12 : 12)];
  let s = '';
  // The writers. Environments are two servers with their own databases; methods are
  // two calls inside one program.
  let A = L.A, B = L.B;
  if (methods) {
    A = small ? [110, 110] : [170, 100];
    B = small ? [110, 372] : [170, 340];
    s += curve([L.P[0] + 30, L.P[1] - 10], [A[0] - 4, A[1]], -10) + curve([L.P[0] + 30, L.P[1] + 10], [B[0] - 4, B[1]], 10);
    s += app(...L.P, small ? 'Program' : 'Java program');
  }
  const startOf = (P, w) => methods ? [P[0] + chipWidth(w.call, size), P[1]] : [P[0] + 32, P[1]];
  s += curve(startOf(A, v.a), ringEdge(A), -12) + curve(startOf(B, v.b), ringEdge(B), 12);
  s += cache(...C, { label: '', filled: now >= 1.8 }) + text(C[0], C[1] - 52, v.ring, { size: small ? 17 : 19 });
  for (const [P, w, D0] of [[A, v.a, L.DA], [B, v.b, L.DB]]) {
    if (methods) {
      s += text(P[0], P[1] - 26, '@Cacheable("products")', { size: 15, colour: '--muted', anchor: 'start' });
      s += chip(P[0], P[1], w.call, '--c1', { anchor: 'start', size });
    } else {
      s += curve([D0[0] + 36, D0[1]], [P[0] - 32, P[1]], 0) + database(...D0, w.dataLabel, w.data) + server(...P, w.label);
    }
  }
  // Entries in the cache, as key and value cells.
  // The ring's entries are listed below it, joined to it by a rule.
  s += curve([C[0], C[1] + 40], small ? [C[0], L.headY - 22] : [L.split, L.headY - 20], 0) + entryHead(L.split, L.headY, 16);
  const rowFor = i => L.rowY(i);
  // The first writer reads its source, then saves its entry.
  const fromA = startOf(A, v.a);
  if (!methods) s += travel(now, 0.3, 0.9, L.DA, L.A, v.a.data, '--db', { size });
  s += travel(now, 1.0, 1.8, fromA, entryKeyAt(L.split, rowFor(0), v.a.key, size), v.a.key, '--c1', { size });
  if (now >= 1.8) s += entry(L.split, rowFor(0), v.a.key, v.a.value, '--cache', { size, valueColour: shared && now >= 4.2 ? '--miss' : '--cache' });
  s += pulse(now, 1.8, ...entryValueAt(L.split, rowFor(0), v.a.value, size), '--cache', 20);
  const answer = L.answer(B);
  // The second writer looks up its own key.
  const fromB = startOf(B, v.b);
  const lookAt = shared ? rowFor(0) : rowFor(1);
  s += travel(now, 3.4, 4.2, fromB, entryKeyAt(L.split, lookAt, v.b.key, size), v.b.key, '--c1', { size });
  if (shared) {
    // A hit on the other writer's entry: its answer comes back.
    s += pulse(now, 4.2, ...entryValueAt(L.split, rowFor(0), v.a.value, size), '--miss', 24);
    s += travel(now, 4.4, 5.2, entryValueAt(L.split, rowFor(0), v.a.value, size), fromB, v.a.value, '--miss', { size });
    if (now >= 5.2) s += chip(...answer, `${v.b.label} gets ${v.a.value}`, '--miss', { anchor: 'start', size }) + pulse(now, 5.2, ...B, '--miss', 30);
  } else {
    // A miss: it builds its own answer and saves it under its own key.
    if (now >= 4.2 && now < 6.2) s += text(L.split - 6, lookAt + 6, methods ? 'miss: builds the reviews' : 'miss: reads live data', { size: 16, colour: '--muted', anchor: 'end' });
    if (!methods) s += travel(now, 4.6, 5.2, L.DB, L.B, v.b.data, '--db', { size });
    s += travel(now, 5.4, 6.2, fromB, entryKeyAt(L.split, lookAt, v.b.key, size), v.b.key, '--c1', { size });
    if (now >= 6.2) s += entry(L.split, lookAt, v.b.key, v.b.value, '--cache', { size }) + pulse(now, 6.2, ...entryValueAt(L.split, lookAt, v.b.value, size), '--cache', 20);
    if (now >= 6.6) s += chip(...answer, `${v.b.label} gets ${v.b.value}`, '--cache', { anchor: 'start', size }) + pulse(now, 6.6, ...B, '--cache', 30);
  }
  if (methods && now >= 2.0) s += chip(...L.answer(A), `cardFor gets ${v.a.value}`, '--cache', { anchor: 'start', size });
  if (now >= 8.2) {
    const [big, sub, colour] = v.outcome;
    s += text(L.W / 2, L.H - 46, big, { size: small ? 18 : 21, weight: 600, colour });
    s += text(L.W / 2, L.H - 18, sub, { size: small ? 15 : 17, colour: '--muted' });
  }
  return svg(s, small, L.W, L.H);
}

const alts = {
  env: 'Staging and production share one Redis. A staging server reads the staging database, where the mug has a £1 test price, and saves the mug’s card under card:v1:glaze:mug and the rest of the key. A production server then looks up the same key, hits, and shows customers the £1 test price.',
  prefix: 'The same two environments, with every key starting with the environment’s name. Staging saves staging:card:…:mug with £1. Production looks up prod:card:…:mug, misses, reads £20 from the production database and saves it under its own key. Each environment reads only its own entries.',
  spring: 'One Java program has two methods, cardFor and reviewsFor, that both cache into the cache named products. Spring’s default key is the argument alone, mug, for both. cardFor saves the mug’s card under the key mug. reviewsFor then looks up mug, hits, and is handed the card instead of the mug’s 3,112 reviews.',
  named: 'The same two methods with keys that name the method: card:mug and reviews:mug. cardFor saves the card; reviewsFor misses, builds the reviews and saves them under its own key. Each method gets its own answer.',
};

const common = { duration: D * 1000, draw };

export const shared = makeScene({
  ...common,
  title: 'Two environments, one store',
  defaultVariant: 'env',
  actions: [{ value: 'env', label: 'No prefix' }, { value: 'prefix', label: 'A prefix per environment' }],
  alt: alts.env,
  altFor: v => alts[v] ?? alts.env,
  textAlternative: `${alts.env} ${alts.prefix}`,
  caption: 'Staging and production, each with its own database, pointed at the same Redis. Unless the key names the environment, whichever fills the card first decides what the other shows. Keys are shortened in the middle.',
});

export const framework = makeScene({
  ...common,
  title: 'A key the framework built',
  defaultVariant: 'spring',
  actions: [{ value: 'spring', label: 'Default key' }, { value: 'named', label: 'Key names the method' }],
  alt: alts.spring,
  altFor: v => alts[v] ?? alts.spring,
  textAlternative: `${alts.spring} ${alts.named}`,
  caption: 'Two Java methods caching into one named cache. Spring’s default key is made from the arguments alone, so two methods that take the same argument share a key unless the key also names the method.',
});

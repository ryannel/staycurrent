// Figures for keys written by someone else: two writers, one store. In each story one
// writer saves an entry, then the other looks up its own key. With nothing to tell the
// writers apart, the lookup hits and returns the first writer's answer; with a part
// that names the writer, it misses and builds its own. The cache is the house ring,
// with its entries listed beside it as key and value cells.
//   shared:    staging and production, each with its own database, pointed at one
//              Redis by a wrong setting, and then each with a Redis of its own.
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
  own: {
    a: { label: 'Staging', dataLabel: 'Test data', data: '£1', key: 'card:…:mug', value: '£1' },
    b: { label: 'Production', dataLabel: 'Live data', data: '£20', key: 'card:…:mug', value: '£20' },
    rings: ['Staging Redis', 'Production Redis'],
    outcome: ['Production shows its own £20', 'staging’s entry is in another Redis', '--cache'],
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

function layout(small, methods, separate) {
  // With a Redis per environment, each ring sits beside its own server and holds one
  // entry, drawn under the ring on a phone and to its right on desktop.
  if (separate && small) {
    return {
      W: 440, H: 690, size: 17,
      A: [190, 96], B: [190, 386], DA: [60, 96], DB: [60, 386],
      rings: [[356, 96], [356, 386]], split: 352, rowAt: [205, 495], missBelow: 36,
      answer: () => [16, 572],
    };
  }
  if (separate) {
    return {
      W: 760, H: 520, size: 15,
      A: [250, 100], B: [250, 340], DA: [80, 100], DB: [80, 340],
      rings: [[400, 100], [400, 340]], split: 600, rowAt: [100, 340], missBelow: 36,
      answer: P => [150, P[1] + 96],
    };
  }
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
  const separate = 'rings' in v;
  const shared = v.a.key === v.b.key && !separate;
  const L = layout(small, methods, separate);
  const { size, C } = L;
  const ringFor = P => separate ? L.rings[P === L.A ? 0 : 1] : C;
  const ringEdge = P => separate ? [ringFor(P)[0] - 37, ringFor(P)[1]] : [C[0] - 37, C[1] + (P[1] < C[1] ? -12 : 12)];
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
  if (separate) {
    // Each server is joined to its own ring, and each ring to its one entry.
    [[A, v.a, 1.8], [B, v.b, 6.2]].forEach(([P, w, filledAt], i) => {
      const R = L.rings[i];
      s += curve(startOf(P, w), ringEdge(P), 0);
      if (!small && now >= filledAt) s += curve([R[0] + 37, R[1]], [L.split - 6 - chipWidth(w.key, size) - 6, R[1]], 0);
      s += cache(...R, { label: '', filled: now >= filledAt }) + text(R[0], R[1] + 37 + (small ? 26 : 30), v.rings[i], { size: small ? 17 : 19 });
    });
  } else {
    s += curve(startOf(A, v.a), ringEdge(A), -12) + curve(startOf(B, v.b), ringEdge(B), 12);
    s += cache(...C, { label: '', filled: now >= 1.8 }) + text(C[0], C[1] - 52, v.ring, { size: small ? 17 : 19 });
  }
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
  if (!separate) s += curve([C[0], C[1] + 40], small ? [C[0], L.headY - 22] : [L.split, L.headY - 20], 0) + entryHead(L.split, L.headY, 16);
  const rowFor = i => separate ? L.rowAt[i] : L.rowY(i);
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
    // The miss is named until the writer's own key sets off for the row, so the
    // travelling chip never lands on the label.
    const missLabel = methods ? 'miss: builds the reviews' : 'miss: reads live data';
    if (now >= 4.2 && now < (separate ? 6.2 : 5.4)) s += separate
      ? text(L.split, lookAt + L.missBelow, missLabel, { size: 16, colour: '--muted' })
      : text(L.split - 6, lookAt + 6, missLabel, { size: 16, colour: '--muted', anchor: 'end' });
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
  own: 'The same two environments, each with a Redis of its own. Staging saves the mug’s card with £1 in the staging Redis. Production looks up the same key in the production Redis, misses, reads £20 from the production database and saves it there. Production shows its own £20.',
  spring: 'One Java program has two methods, cardFor and reviewsFor, that both cache into the cache named products. Spring’s default key is the argument alone, mug, for both. cardFor saves the mug’s card under the key mug. reviewsFor then looks up mug, hits, and is handed the card instead of the mug’s 3,112 reviews.',
  named: 'The same two methods with keys that name the method: card:mug and reviews:mug. cardFor saves the card; reviewsFor misses, builds the reviews and saves them under its own key. Each method gets its own answer.',
};

const common = { duration: D * 1000, draw };

export const shared = makeScene({
  ...common,
  title: 'Two environments, one store',
  defaultVariant: 'env',
  actions: [{ value: 'env', label: 'One Redis' }, { value: 'own', label: 'A Redis each' }],
  alt: alts.env,
  altFor: v => alts[v] ?? alts.env,
  textAlternative: `${alts.env} ${alts.own}`,
  caption: 'Staging and production, each with its own database. If a wrong setting points both at one Redis, they build the same key for the mug, and whichever fills it first decides what the other shows. With a Redis each, they never meet. Keys are shortened in the middle.',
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

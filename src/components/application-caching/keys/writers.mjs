// Figures for keys written by someone else: two writers, one store. In each story one
// writer saves an entry, then the other looks up its own key. With nothing to tell the
// writers apart, the lookup hits and returns the first writer's answer; with a part
// that names the writer, it misses and builds its own.
//   shared:    staging and production pointed at one Redis, without and with a prefix.
//   framework: two Spring methods caching into one named cache, with the default key
//              (the argument only) and with a key that names the method.
import { chip, curve, makeScene, pulse, server, svg, text, travel } from '../bounce/ink.mjs';

const D = 10;
const stories = {
  env: {
    a: { label: 'Staging', note: 'reads the staging database', key: 'card:…:mug', value: '£1' },
    b: { label: 'Production', note: 'reads the production database', key: 'card:…:mug', value: '£20' },
    title: 'One Redis for both',
    outcome: ['Production shows staging’s £1 test price', 'nothing in the key says who wrote it', '--miss'],
  },
  prefix: {
    a: { label: 'Staging', note: 'reads the staging database', key: 'staging:card:…:mug', value: '£1' },
    b: { label: 'Production', note: 'reads the production database', key: 'prod:card:…:mug', value: '£20' },
    title: 'One Redis for both',
    outcome: ['Each environment reads only its own entries', 'the prefix names who wrote the entry', '--cache'],
  },
  spring: {
    a: { label: 'cardFor', note: '@Cacheable("products")', key: 'mug', value: 'Blue mug £20' },
    b: { label: 'reviewsFor', note: '@Cacheable("products")', key: 'mug', value: '3,112 reviews' },
    title: 'Cache “products”',
    outcome: ['The reviews method is handed the card', 'the default key holds the argument, not the method', '--miss'],
  },
  named: {
    a: { label: 'cardFor', note: '@Cacheable("products")', key: 'card:mug', value: 'Blue mug £20' },
    b: { label: 'reviewsFor', note: '@Cacheable("products")', key: 'reviews:mug', value: '3,112 reviews' },
    title: 'Cache “products”',
    outcome: ['Each method gets its own answer', 'the key names the method as well as the product', '--cache'],
  },
};

function draw(t, variant, small) {
  const v = stories[variant] ?? stories.env;
  const now = t * D;
  const shared = v.a.key === v.b.key;
  const W = small ? 440 : 760, H = small ? 590 : 540;
  const A = small ? [78, 96] : [90, 100], B = small ? [78, 376] : [90, 320];
  const CX = small ? 318 : 560;
  const titleY = small ? 212 : 120;
  const entryY = i => (small ? 252 : 180) + i * (small ? 48 : 52);
  const size = small ? 14 : 15;
  const NX = small ? 16 : 24;
  const target = [CX, entryY(0)];
  let s = curve([A[0] + 34, A[1]], [CX - 70, titleY + 10], -10, { opacity: 0.5 })
    + curve([B[0] + 34, B[1]], [CX - 70, entryY(shared ? 0 : 1)], 10, { opacity: 0.5 });
  s += server(...A, v.a.label) + server(...B, v.b.label);
  s += text(NX, A[1] + 86, v.a.note, { size: 15, colour: '--muted', anchor: 'start' });
  s += text(NX, B[1] + 86, v.b.note, { size: 15, colour: '--muted', anchor: 'start' });
  s += text(CX, titleY, v.title, { size: small ? 18 : 19, weight: 600 });
  // The first writer saves its entry.
  s += travel(now, 0.6, 1.8, [A[0] + 30, A[1]], target, v.a.key, '--c1', { bend: -10, size: 14 });
  if (now >= 1.8) s += chip(CX, entryY(0), `${v.a.key}  ${v.a.value}`, shared && now >= 4.8 ? '--miss' : '--cache', { size });
  s += pulse(now, 1.8, CX, entryY(0), '--cache', 30);
  // The second writer looks up its own key.
  const lookAt = shared ? entryY(0) : entryY(1);
  s += travel(now, 3.6, 4.8, [B[0] + 30, B[1]], [CX, lookAt], v.b.key, '--c1', { bend: 10, size: 14 });
  const answerY = B[1] + (small ? 116 : 116);
  if (shared) {
    // A hit on the other writer's entry: its answer comes back.
    s += pulse(now, 4.8, CX, entryY(0), '--miss', 40);
    s += travel(now, 5.2, 6.4, [CX, entryY(0)], [B[0] + 30, B[1]], v.a.value, '--miss', { bend: 30, size: 14 });
    if (now >= 6.4) {
      s += chip(NX, answerY, `${v.b.label} gets ${v.a.value}`, '--miss', { anchor: 'start', size });
      s += pulse(now, 6.4, ...B, '--miss', 30);
    }
  } else {
    // A miss: it builds its own answer and saves it under its own key.
    if (now >= 4.8 && now < 6.4) s += text(CX, entryY(1) + 6, 'miss', { size: 16, colour: '--muted' });
    if (now >= 6.4) s += chip(CX, entryY(1), `${v.b.key}  ${v.b.value}`, '--cache', { size }) + pulse(now, 6.4, CX, entryY(1), '--cache', 30);
    if (now >= 6.6) {
      s += chip(NX, answerY, `${v.b.label} gets ${v.b.value}`, '--cache', { anchor: 'start', size });
      s += pulse(now, 6.6, ...B, '--cache', 30);
    }
  }
  if (now >= 8.2) {
    const [big, sub, colour] = v.outcome;
    s += text(W / 2, H - 46, big, { size: small ? 18 : 21, weight: 600, colour });
    s += text(W / 2, H - 18, sub, { size: small ? 15 : 17, colour: '--muted' });
  }
  return svg(s, small, W, H);
}

const alts = {
  env: 'Staging and production share one Redis. A staging server, reading the staging database where the mug has a £1 test price, saves the mug’s card under card:v1:north:mug and the rest of the key. A production server then looks up the same key, hits, and shows customers the £1 test price.',
  prefix: 'The same two environments, with every key starting with the environment’s name. Staging saves staging:card:…:mug with £1. Production looks up prod:card:…:mug, misses, builds the card from the production database and saves it with £20. Each environment reads only its own entries.',
  spring: 'Two Java methods, cardFor and reviewsFor, both cache into the cache named products. Spring’s default key is the argument alone, mug, for both. cardFor saves the mug’s card under mug. reviewsFor then looks up mug, hits, and is handed the card instead of the mug’s 3,112 reviews.',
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
  caption: 'Staging and production pointed at one Redis. Unless the key names the environment, whichever writes first decides what the other reads. Keys are shortened in the middle.',
});

export const framework = makeScene({
  ...common,
  title: 'A key the framework built',
  defaultVariant: 'spring',
  actions: [{ value: 'spring', label: 'Default key' }, { value: 'named', label: 'Key names the method' }],
  alt: alts.spring,
  altFor: v => alts[v] ?? alts.spring,
  textAlternative: `${alts.spring} ${alts.named}`,
  caption: 'Two methods caching into one named cache. Spring’s default key is built from the arguments only, so methods that take the same argument share a key unless you name them in it.',
});
